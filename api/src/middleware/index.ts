/**
 * Middleware Index - Export all middleware
 */

export {
  authenticateToken,
  optionalAuth,
  requireRole,
  requireAdmin,
  requireManager,
  requireUser,
  requireOwnershipOrAdmin,
  requirePermission,
  hasPermission,
  generateTokens,
  verifyToken,
} from './auth';

export {
  rateLimit,
  apiRateLimit,
  authRateLimit,
  webhookRateLimit,
  publicRateLimit,
  SlidingWindowRateLimiter,
  skipRateLimit,
  type RateLimitConfig,
  type IDistributedRateLimiter,
} from './rateLimiter';

export {
  validateBody,
  validateQuery,
  validateParams,
  sanitizeInput,
  schemas,
  type ValidationSchema,
  type ValidationError,
} from './validation';
