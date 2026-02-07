/**
 * Webhook Routes
 * Handles Stripe webhooks and other external service callbacks
 */

import { Router, Request, Response } from 'express';
import { webhookRateLimit } from '../middleware';

const router = Router();

/**
 * POST /api/webhooks/stripe
 * Handle Stripe webhooks
 */
router.post(
  '/stripe',
  webhookRateLimit,
  async (req: Request, res: Response): Promise<void> => {
    const signature = req.headers['stripe-signature'] as string;

    if (!signature) {
      res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_SIGNATURE',
          message: 'Stripe signature required',
        },
      });
      return;
    }

    try {
      // This would use StripePaymentProvider.constructEvent in production
      // const event = stripeProvider.constructEvent(req.body, signature);

      const event = req.body;

      // Handle different event types
      switch (event.type) {
        case 'payment_intent.succeeded':
          // Handle successful payment
          console.log('Payment succeeded:', event.data.object.id);
          break;

        case 'payment_intent.payment_failed':
          // Handle failed payment
          console.log('Payment failed:', event.data.object.id);
          break;

        case 'invoice.paid':
          // Handle paid invoice
          console.log('Invoice paid:', event.data.object.id);
          break;

        case 'invoice.payment_failed':
          // Handle failed invoice payment
          console.log('Invoice payment failed:', event.data.object.id);
          break;

        case 'customer.subscription.created':
          // Handle subscription creation
          console.log('Subscription created:', event.data.object.id);
          break;

        case 'customer.subscription.updated':
          // Handle subscription update
          console.log('Subscription updated:', event.data.object.id);
          break;

        case 'customer.subscription.deleted':
          // Handle subscription cancellation
          console.log('Subscription deleted:', event.data.object.id);
          break;

        default:
          console.log('Unhandled event type:', event.type);
      }

      // Acknowledge receipt
      res.json({ received: true });
    } catch (error) {
      console.error('Webhook error:', error);
      res.status(400).json({
        success: false,
        error: {
          code: 'WEBHOOK_ERROR',
          message: 'Invalid webhook payload',
        },
      });
    }
  }
);

/**
 * POST /api/webhooks/test
 * Test webhook endpoint (for development)
 */
router.post(
  '/test',
  webhookRateLimit,
  (req: Request, res: Response): void => {
    console.log('Test webhook received:', req.body);
    
    res.json({
      success: true,
      data: { received: true, timestamp: new Date().toISOString() },
    });
  }
);

export default router;
