/**
 * Routes Index - Export all routes
 */

import { Router } from 'express';
import authRoutes from './auth';
import plansRoutes from './plans';
import cartRoutes from './cart';
import checkoutRoutes from './checkout';
import webhookRoutes from './webhooks';

const router = Router();

// API routes
router.use('/auth', authRoutes);
router.use('/plans', plansRoutes);
router.use('/cart', cartRoutes);
router.use('/checkout', checkoutRoutes);
router.use('/webhooks', webhookRoutes);

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    },
  });
});

export default router;
