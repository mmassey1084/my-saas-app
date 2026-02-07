/**
 * Cart Routes
 * Handles shopping cart operations
 */

import { Router, Request, Response } from 'express';
import { Cart } from '../models';
import { authenticateToken, apiRateLimit } from '../middleware';
import { validateBody, schemas } from '../middleware/validation';
import { BillingInterval } from '../../../shared/types';

const router = Router();

// In-memory cart store (replace with Redis in production)
const carts = new Map<string, Cart>();

// Get or create cart for account
function getOrCreateCart(accountId: string): Cart {
  for (const cart of carts.values()) {
    if (cart.accountId === accountId) {
      // Check if expired
      if (cart.isExpired()) {
        cart.clear();
      }
      return cart;
    }
  }

  const cart = Cart.create(accountId);
  carts.set(cart.id, cart);
  return cart;
}

/**
 * GET /api/cart
 * Get current user's cart
 */
router.get(
  '/',
  authenticateToken,
  apiRateLimit,
  (req: Request, res: Response): void => {
    const cart = getOrCreateCart(req.user!.userId);

    res.json({
      success: true,
      data: { cart: cart.toJSON() },
    });
  }
);

/**
 * POST /api/cart/items
 * Add item to cart
 */
router.post(
  '/items',
  authenticateToken,
  apiRateLimit,
  validateBody(schemas.addToCart),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { itemId, type, quantity, billingInterval } = req.body;
      const cart = getOrCreateCart(req.user!.userId);

      // Fetch item details (would use repositories in production)
      let item;
      if (type === 'plan') {
        // Fetch plan
        item = { id: itemId, name: 'Plan', description: '', basePrice: 0, billingInterval: BillingInterval.MONTHLY };
      } else {
        // Fetch add-on
        item = { id: itemId, name: 'Add-on', description: '', price: 0, billingInterval: BillingInterval.MONTHLY, compatiblePlans: [], dependencies: [], type: 'feature' };
      }

      // Add to cart
      const cartItem = cart.addItem(
        item as any,
        type,
        quantity,
        billingInterval
      );

      res.json({
        success: true,
        data: {
          cart: cart.toJSON(),
          addedItem: cartItem,
        },
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        error: {
          code: 'ADD_ITEM_ERROR',
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * PUT /api/cart/items/:itemId
 * Update cart item quantity
 */
router.put(
  '/items/:itemId',
  authenticateToken,
  apiRateLimit,
  (req: Request, res: Response): void => {
    try {
      const { itemId } = req.params;
      const { quantity } = req.body;
      const cart = getOrCreateCart(req.user!.userId);

      const updated = cart.updateItemQuantity(itemId, quantity);

      if (!updated) {
        res.status(404).json({
          success: false,
          error: {
            code: 'ITEM_NOT_FOUND',
            message: 'Cart item not found',
          },
        });
        return;
      }

      res.json({
        success: true,
        data: { cart: cart.toJSON() },
      });
    } catch (error) {
      res.status(400).json({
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
 * DELETE /api/cart/items/:itemId
 * Remove item from cart
 */
router.delete(
  '/items/:itemId',
  authenticateToken,
  apiRateLimit,
  (req: Request, res: Response): void => {
    const { itemId } = req.params;
    const cart = getOrCreateCart(req.user!.userId);

    const removed = cart.removeItem(itemId);

    if (!removed) {
      res.status(404).json({
        success: false,
        error: {
          code: 'ITEM_NOT_FOUND',
          message: 'Cart item not found',
        },
      });
      return;
    }

    res.json({
      success: true,
      data: { cart: cart.toJSON() },
    });
  }
);

/**
 * POST /api/cart/coupon
 * Apply coupon to cart
 */
router.post(
  '/coupon',
  authenticateToken,
  apiRateLimit,
  validateBody(schemas.applyCoupon),
  (req: Request, res: Response): void => {
    const { code } = req.body;
    const cart = getOrCreateCart(req.user!.userId);

    // Validate coupon (would use promotion engine in production)
    cart.applyCoupon(code);

    res.json({
      success: true,
      data: { cart: cart.toJSON() },
    });
  }
);

/**
 * DELETE /api/cart/coupon
 * Remove coupon from cart
 */
router.delete(
  '/coupon',
  authenticateToken,
  apiRateLimit,
  (req: Request, res: Response): void => {
    const cart = getOrCreateCart(req.user!.userId);
    cart.removeCoupon();

    res.json({
      success: true,
      data: { cart: cart.toJSON() },
    });
  }
);

/**
 * DELETE /api/cart
 * Clear cart
 */
router.delete(
  '/',
  authenticateToken,
  apiRateLimit,
  (req: Request, res: Response): void => {
    const cart = getOrCreateCart(req.user!.userId);
    cart.clear();

    res.json({
      success: true,
      data: { cart: cart.toJSON() },
    });
  }
);

/**
 * GET /api/cart/summary
 * Get cart summary with pricing
 */
router.get(
  '/summary',
  authenticateToken,
  apiRateLimit,
  (req: Request, res: Response): void => {
    const cart = getOrCreateCart(req.user!.userId);
    const summary = cart.getSummary();

    res.json({
      success: true,
      data: { summary },
    });
  }
);

/**
 * POST /api/cart/validate
 * Validate cart for checkout
 */
router.post(
  '/validate',
  authenticateToken,
  apiRateLimit,
  (req: Request, res: Response): void => {
    const cart = getOrCreateCart(req.user!.userId);
    const validation = cart.validate();

    res.json({
      success: true,
      data: {
        valid: validation.valid,
        errors: validation.errors,
        canCheckout: cart.canCheckout(),
      },
    });
  }
);

export default router;
