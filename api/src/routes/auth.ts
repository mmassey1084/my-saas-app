/**
 * Authentication Routes
 * Handles user registration, login, logout, and token refresh
 */

import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { User } from '../models';
import { generateTokens, authenticateToken } from '../middleware/auth';
import { validateBody, schemas, authRateLimit } from '../middleware';
import { UserRole } from '../../../shared/types';

const router = Router();

// In-memory user store (replace with database in production)
const users = new Map<string, User>();

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post(
  '/register',
  authRateLimit,
  validateBody(schemas.register),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password, firstName, lastName, companyName } = req.body;

      // Check if user already exists
      for (const user of users.values()) {
        if (user.email === email.toLowerCase()) {
          res.status(409).json({
            success: false,
            error: {
              code: 'EMAIL_EXISTS',
              message: 'User with this email already exists',
            },
          });
          return;
        }
      }

      // Create new user
      const user = await User.create(email, password, firstName, lastName);
      users.set(user.id, user);

      // Generate tokens
      const tokens = generateTokens({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      res.status(201).json({
        success: true,
        data: {
          user: user.toJSON(),
          tokens,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'REGISTRATION_ERROR',
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * POST /api/auth/login
 * Login user
 */
router.post(
  '/login',
  authRateLimit,
  validateBody(schemas.login),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password } = req.body;

      // Find user by email
      let user: User | undefined;
      for (const u of users.values()) {
        if (u.email === email.toLowerCase()) {
          user = u;
          break;
        }
      }

      if (!user) {
        res.status(401).json({
          success: false,
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid email or password',
          },
        });
        return;
      }

      // Verify password
      const isValidPassword = await user.verifyPassword(password);
      if (!isValidPassword) {
        res.status(401).json({
          success: false,
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid email or password',
          },
        });
        return;
      }

      // Record login
      user.recordLogin();

      // Generate tokens
      const tokens = generateTokens({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      res.json({
        success: true,
        data: {
          user: user.toJSON(),
          tokens,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'LOGIN_ERROR',
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * POST /api/auth/logout
 * Logout user (invalidate token)
 */
router.post(
  '/logout',
  authenticateToken,
  (req: Request, res: Response): void => {
    // In a production system, you would add the token to a blacklist
    // or use short-lived tokens with a refresh token mechanism
    res.json({
      success: true,
      data: { message: 'Logged out successfully' },
    });
  }
);

/**
 * POST /api/auth/refresh
 * Refresh access token
 */
router.post(
  '/refresh',
  authRateLimit,
  (req: Request, res: Response): void => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_TOKEN',
          message: 'Refresh token required',
        },
      });
      return;
    }

    try {
      // Verify refresh token
      const decoded = require('jsonwebtoken').verify(refreshToken, process.env.JWT_SECRET || 'your-secret-key-change-in-production');
      
      // Find user
      const user = users.get(decoded.userId);
      if (!user) {
        res.status(401).json({
          success: false,
          error: {
            code: 'INVALID_TOKEN',
            message: 'Invalid refresh token',
          },
        });
        return;
      }

      // Generate new tokens
      const tokens = generateTokens({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      res.json({
        success: true,
        data: { tokens },
      });
    } catch (error) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid refresh token',
        },
      });
    }
  }
);

/**
 * GET /api/auth/me
 * Get current user profile
 */
router.get(
  '/me',
  authenticateToken,
  (req: Request, res: Response): void => {
    const user = users.get(req.user!.userId);
    
    if (!user) {
      res.status(404).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found',
        },
      });
      return;
    }

    res.json({
      success: true,
      data: { user: user.toJSON() },
    });
  }
);

/**
 * PUT /api/auth/me
 * Update current user profile
 */
router.put(
  '/me',
  authenticateToken,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const user = users.get(req.user!.userId);
      
      if (!user) {
        res.status(404).json({
          success: false,
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User not found',
          },
        });
        return;
      }

      const { firstName, lastName, email } = req.body;
      user.updateProfile({ firstName, lastName, email });

      res.json({
        success: true,
        data: { user: user.toJSON() },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'UPDATE_ERROR',
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * POST /api/auth/change-password
 * Change user password
 */
router.post(
  '/change-password',
  authenticateToken,
  authRateLimit,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = users.get(req.user!.userId);
      
      if (!user) {
        res.status(404).json({
          success: false,
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User not found',
          },
        });
        return;
      }

      // Verify current password
      const isValid = await user.verifyPassword(currentPassword);
      if (!isValid) {
        res.status(401).json({
          success: false,
          error: {
            code: 'INVALID_PASSWORD',
            message: 'Current password is incorrect',
          },
        });
        return;
      }

      // Change password
      await user.changePassword(newPassword);

      res.json({
        success: true,
        data: { message: 'Password changed successfully' },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'PASSWORD_CHANGE_ERROR',
          message: (error as Error).message,
        },
      });
    }
  }
);

export default router;
