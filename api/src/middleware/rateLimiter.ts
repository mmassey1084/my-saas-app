/**
 * Rate Limiting Middleware
 * Implements token bucket algorithm for rate limiting
 * 
 * ALGORITHM: Token Bucket
 * -----------------------
 * Time Complexity: O(1) per request
 * Space Complexity: O(n) where n = number of unique clients
 * 
 * Each client has a bucket with tokens.
 * - Tokens are added at a fixed rate (tokens per second)
 - Each request consumes 1 token
 * - If no tokens available, request is rejected
 * 
 * TRADEOFFS:
 * - Memory: Stores state for each client
 * - Accuracy: In-memory only (use Redis in production for distributed systems)
 * - Burst handling: Allows short bursts up to bucket capacity
 */

import { Request, Response, NextFunction } from 'express';

// Rate limit configuration
export interface RateLimitConfig {
  windowMs: number;      // Time window in milliseconds
  maxRequests: number;   // Max requests per window
  keyPrefix?: string;    // Prefix for rate limit keys
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}

// Client rate limit state
interface ClientState {
  tokens: number;
  lastRefill: number;
  resetTime: number;
}

// In-memory store (use Redis in production)
const clientStore = new Map<string, ClientState>();

// Default configurations
export const defaultConfig: RateLimitConfig = {
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 100,
  keyPrefix: 'rl',
};

// Strict configuration for sensitive endpoints
export const strictConfig: RateLimitConfig = {
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 10,
  keyPrefix: 'rl:strict',
};

// Lenient configuration for public endpoints
export const lenientConfig: RateLimitConfig = {
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 1000,
  keyPrefix: 'rl:lenient',
};

// Get client identifier
function getClientKey(req: Request, config: RateLimitConfig): string {
  // Use IP address + optional user ID
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const userId = (req as any).user?.userId;
  const key = userId ? `${ip}:${userId}` : ip;
  return `${config.keyPrefix}:${key}`;
}

// Token bucket algorithm
function checkRateLimit(key: string, config: RateLimitConfig): {
  allowed: boolean;
  remaining: number;
  resetTime: number;
} {
  const now = Date.now();
  const refillRate = config.maxRequests / config.windowMs; // tokens per ms

  let state = clientStore.get(key);

  if (!state) {
    // New client - create new bucket
    state = {
      tokens: config.maxRequests - 1, // Consume 1 for current request
      lastRefill: now,
      resetTime: now + config.windowMs,
    };
    clientStore.set(key, state);
    
    return {
      allowed: true,
      remaining: state.tokens,
      resetTime: state.resetTime,
    };
  }

  // Refill tokens based on time passed
  const timePassed = now - state.lastRefill;
  const tokensToAdd = timePassed * refillRate;
  state.tokens = Math.min(config.maxRequests, state.tokens + tokensToAdd);
  state.lastRefill = now;

  // Check if request can be processed
  if (state.tokens >= 1) {
    state.tokens -= 1;
    
    return {
      allowed: true,
      remaining: Math.floor(state.tokens),
      resetTime: state.resetTime,
    };
  }

  // Rate limit exceeded
  return {
    allowed: false,
    remaining: 0,
    resetTime: state.resetTime,
  };
}

// Clean up expired entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, state] of clientStore.entries()) {
    if (now > state.resetTime) {
      clientStore.delete(key);
    }
  }
}, 60 * 1000); // Clean up every minute

// Rate limiting middleware factory
export function rateLimit(config: Partial<RateLimitConfig> = {}) {
  const finalConfig = { ...defaultConfig, ...config };

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = getClientKey(req, finalConfig);
    const result = checkRateLimit(key, finalConfig);

    // Set rate limit headers
    res.setHeader('X-RateLimit-Limit', finalConfig.maxRequests);
    res.setHeader('X-RateLimit-Remaining', result.remaining);
    res.setHeader('X-RateLimit-Reset', Math.ceil(result.resetTime / 1000));

    if (!result.allowed) {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests, please try again later',
          details: {
            retryAfter: Math.ceil((result.resetTime - Date.now()) / 1000),
          },
        },
      });
      return;
    }

    next();
  };
}

// Specific rate limiters for different endpoints
export const apiRateLimit = rateLimit(defaultConfig);
export const authRateLimit = rateLimit(strictConfig);
export const webhookRateLimit = rateLimit({
  windowMs: 60 * 1000,
  maxRequests: 100,
  keyPrefix: 'rl:webhook',
});
export const publicRateLimit = rateLimit(lenientConfig);

// Sliding window rate limiter (more accurate but more memory-intensive)
export class SlidingWindowRateLimiter {
  private windows = new Map<string, number[]>();
  private windowSize: number;
  private maxRequests: number;

  constructor(windowSizeMs: number, maxRequests: number) {
    this.windowSize = windowSizeMs;
    this.maxRequests = maxRequests;
  }

  checkLimit(key: string): { allowed: boolean; remaining: number; resetTime: number } {
    const now = Date.now();
    const windowStart = now - this.windowSize;

    // Get or create request timestamps for this key
    let timestamps = this.windows.get(key) || [];

    // Remove old timestamps outside the window
    timestamps = timestamps.filter(ts => ts > windowStart);

    // Check if under limit
    if (timestamps.length < this.maxRequests) {
      timestamps.push(now);
      this.windows.set(key, timestamps);

      return {
        allowed: true,
        remaining: this.maxRequests - timestamps.length,
        resetTime: now + this.windowSize,
      };
    }

    // Rate limit exceeded
    return {
      allowed: false,
      remaining: 0,
      resetTime: timestamps[0] + this.windowSize,
    };
  }

  reset(key: string): void {
    this.windows.delete(key);
  }
}

// Distributed rate limiter interface (for Redis implementation)
export interface IDistributedRateLimiter {
  checkLimit(key: string, limit: number, window: number): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: number;
  }>;
}

// Rate limit skip middleware (for health checks, etc.)
export function skipRateLimit(req: Request): boolean {
  // Skip rate limiting for health checks
  if (req.path === '/health') return true;
  
  // Skip for internal IPs (configure as needed)
  const internalIPs = ['127.0.0.1', '::1', 'localhost'];
  if (internalIPs.includes(req.ip || '')) return true;

  return false;
}
