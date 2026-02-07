/**
 * Authentication Middleware
 * JWT-based authentication with role-based access control
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole, IJWTPayload } from '../../../shared/types';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: IJWTPayload;
    }
  }
}

// Configuration
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
const REFRESH_TOKEN_EXPIRES_IN = process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';

// Generate JWT tokens
export function generateTokens(payload: Omit<IJWTPayload, 'iat' | 'exp'>): {
  accessToken: string;
  refreshToken: string;
} {
  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  const refreshToken = jwt.sign(
    { userId: payload.userId },
    JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRES_IN }
  );

  return { accessToken, refreshToken };
}

// Verify JWT token
export function verifyToken(token: string): IJWTPayload {
  return jwt.verify(token, JWT_SECRET) as IJWTPayload;
}

// Authentication middleware
export function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Access token required',
      },
    });
    return;
  }

  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        success: false,
        error: {
          code: 'TOKEN_EXPIRED',
          message: 'Token has expired',
        },
      });
      return;
    }

    res.status(403).json({
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: 'Invalid token',
      },
    });
  }
}

// Optional authentication (doesn't fail if no token)
export function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token) {
    try {
      const decoded = verifyToken(token);
      req.user = decoded;
    } catch {
      // Ignore invalid tokens for optional auth
    }
  }

  next();
}

// Role-based access control middleware
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions',
        },
      });
      return;
    }

    next();
  };
}

// Require admin role
export const requireAdmin = requireRole(UserRole.ADMIN);

// Require manager or admin role
export const requireManager = requireRole(UserRole.ADMIN, UserRole.MANAGER);

// Require any authenticated user
export const requireUser = requireRole(UserRole.ADMIN, UserRole.MANAGER, UserRole.USER, UserRole.SUPPORT);

// Check if user owns resource or is admin
export function requireOwnershipOrAdmin(
  getResourceOwnerId: (req: Request) => string | Promise<string>
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
      return;
    }

    // Admin can access anything
    if (req.user.role === UserRole.ADMIN) {
      next();
      return;
    }

    // Check ownership
    const ownerId = await getResourceOwnerId(req);
    if (ownerId !== req.user.userId) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to access this resource',
        },
      });
      return;
    }

    next();
  };
}

// Permission check helper
export function hasPermission(
  userRole: UserRole,
  requiredPermission: string
): boolean {
  const permissions: Record<UserRole, string[]> = {
    [UserRole.ADMIN]: ['*'], // Admin has all permissions
    [UserRole.MANAGER]: [
      'users:read',
      'users:update',
      'plans:read',
      'plans:update',
      'orders:read',
      'orders:update',
      'promotions:read',
      'promotions:update',
    ],
    [UserRole.USER]: [
      'users:read:own',
      'users:update:own',
      'orders:read:own',
      'subscriptions:read:own',
      'subscriptions:update:own',
    ],
    [UserRole.SUPPORT]: [
      'users:read',
      'orders:read',
      'subscriptions:read',
      'support:*',
    ],
  };

  const userPermissions = permissions[userRole] || [];
  
  // Check for wildcard permission
  if (userPermissions.includes('*')) return true;
  
  // Check for exact permission
  if (userPermissions.includes(requiredPermission)) return true;
  
  // Check for wildcard sub-permissions (e.g., 'users:*' matches 'users:read')
  const wildcardPerm = requiredPermission.split(':').slice(0, -1).join(':') + ':*';
  if (userPermissions.includes(wildcardPerm)) return true;

  return false;
}

// Permission middleware
export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
      return;
    }

    if (!hasPermission(req.user.role, permission)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Permission '${permission}' required`,
        },
      });
      return;
    }

    next();
  };
}
