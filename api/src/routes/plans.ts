/**
 * Plans Routes
 * Handles subscription plan CRUD and listing
 */

import { Router, Request, Response } from 'express';
import { SubscriptionPlan } from '../models';
import { authenticateToken, requireAdmin, apiRateLimit } from '../middleware';
import { BillingInterval } from '../../../shared/types';

const router = Router();

// In-memory plan store (replace with database in production)
const plans = new Map<string, SubscriptionPlan>();

// Initialize with default plans
function initializePlans(): void {
  const starter = SubscriptionPlan.createStarterPlan();
  const professional = SubscriptionPlan.createProfessionalPlan();
  const enterprise = SubscriptionPlan.createEnterprisePlan();

  plans.set(starter.id, starter);
  plans.set(professional.id, professional);
  plans.set(enterprise.id, enterprise);
}

initializePlans();

/**
 * GET /api/plans
 * List all public plans
 */
router.get(
  '/',
  apiRateLimit,
  (req: Request, res: Response): void => {
    const { interval, includeHidden } = req.query;

    let planList = Array.from(plans.values());

    // Filter by visibility
    if (includeHidden !== 'true') {
      planList = planList.filter(p => p.isPublic);
    }

    // Transform based on billing interval
    const result = planList.map(plan => {
      const basePlan = plan.toJSON();
      
      if (interval && ['monthly', 'quarterly', 'annual'].includes(interval as string)) {
        const intervalPricing = {
          monthly: plan.getPrice(1, BillingInterval.MONTHLY),
          quarterly: plan.getPrice(1, BillingInterval.QUARTERLY),
          annual: plan.getPrice(1, BillingInterval.ANNUAL),
          annualSavings: plan.getAnnualSavings(1),
        };
        return { ...basePlan, intervalPricing };
      }

      return basePlan;
    });

    res.json({
      success: true,
      data: { plans: result },
      meta: {
        total: result.length,
        timestamp: new Date().toISOString(),
      },
    });
  }
);

/**
 * GET /api/plans/:id
 * Get plan by ID or slug
 */
router.get(
  '/:id',
  apiRateLimit,
  (req: Request, res: Response): void => {
    const { id } = req.params;

    // Try to find by ID first, then by slug
    let plan = plans.get(id);
    if (!plan) {
      for (const p of plans.values()) {
        if (p.slug === id) {
          plan = p;
          break;
        }
      }
    }

    if (!plan || !plan.isPublic) {
      res.status(404).json({
        success: false,
        error: {
          code: 'PLAN_NOT_FOUND',
          message: 'Plan not found',
        },
      });
      return;
    }

    // Add interval pricing
    const intervalPricing = {
      monthly: plan.getPrice(1, BillingInterval.MONTHLY),
      quarterly: plan.getPrice(1, BillingInterval.QUARTERLY),
      annual: plan.getPrice(1, BillingInterval.ANNUAL),
      annualSavings: plan.getAnnualSavings(1),
    };

    res.json({
      success: true,
      data: {
        plan: {
          ...plan.toJSON(),
          intervalPricing,
        },
      },
    });
  }
);

/**
 * POST /api/plans
 * Create a new plan (Admin only)
 */
router.post(
  '/',
  authenticateToken,
  requireAdmin,
  apiRateLimit,
  (req: Request, res: Response): void => {
    try {
      const {
        name,
        description,
        slug,
        features,
        basePrice,
        billingInterval,
        tier,
        maxUsers,
        maxProjects,
        maxStorage,
        trialDays,
        setupFee,
      } = req.body;

      // Check if slug already exists
      for (const plan of plans.values()) {
        if (plan.slug === slug) {
          res.status(409).json({
            success: false,
            error: {
              code: 'SLUG_EXISTS',
              message: 'Plan with this slug already exists',
            },
          });
          return;
        }
      }

      const plan = new SubscriptionPlan({
        name,
        description,
        slug,
        features: features || [],
        basePrice,
        billingInterval: billingInterval || BillingInterval.MONTHLY,
        tier: tier || 1,
        maxUsers,
        maxProjects,
        maxStorage,
        trialDays: trialDays || 14,
        setupFee,
      });

      plans.set(plan.id, plan);

      res.status(201).json({
        success: true,
        data: { plan: plan.toJSON() },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'CREATE_ERROR',
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * PUT /api/plans/:id
 * Update a plan (Admin only)
 */
router.put(
  '/:id',
  authenticateToken,
  requireAdmin,
  apiRateLimit,
  (req: Request, res: Response): void => {
    try {
      const { id } = req.params;
      const plan = plans.get(id);

      if (!plan) {
        res.status(404).json({
          success: false,
          error: {
            code: 'PLAN_NOT_FOUND',
            message: 'Plan not found',
          },
        });
        return;
      }

      const {
        name,
        description,
        features,
        basePrice,
        isPublic,
        maxUsers,
        maxProjects,
        maxStorage,
        trialDays,
      } = req.body;

      if (name) plan.name = name;
      if (description) plan.updateDescription(description);
      if (features) plan.features = features;
      if (basePrice !== undefined) plan.updatePricing(basePrice);
      if (isPublic !== undefined) plan.setVisibility(isPublic);
      if (maxUsers !== undefined) plan.maxUsers = maxUsers;
      if (maxProjects !== undefined) plan.maxProjects = maxProjects;
      if (maxStorage !== undefined) plan.maxStorage = maxStorage;
      if (trialDays !== undefined) plan.extendTrial(trialDays);

      res.json({
        success: true,
        data: { plan: plan.toJSON() },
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
 * DELETE /api/plans/:id
 * Delete a plan (Admin only)
 */
router.delete(
  '/:id',
  authenticateToken,
  requireAdmin,
  apiRateLimit,
  (req: Request, res: Response): void => {
    const { id } = req.params;
    const plan = plans.get(id);

    if (!plan) {
      res.status(404).json({
        success: false,
        error: {
          code: 'PLAN_NOT_FOUND',
          message: 'Plan not found',
        },
      });
      return;
    }

    // Soft delete by hiding
    plan.setVisibility(false);

    res.json({
      success: true,
      data: { message: 'Plan deleted successfully' },
    });
  }
);

/**
 * GET /api/plans/:id/compatible-addons
 * Get compatible add-ons for a plan
 */
router.get(
  '/:id/compatible-addons',
  apiRateLimit,
  (req: Request, res: Response): void => {
    const { id } = req.params;
    const plan = plans.get(id);

    if (!plan) {
      res.status(404).json({
        success: false,
        error: {
          code: 'PLAN_NOT_FOUND',
          message: 'Plan not found',
        },
      });
      return;
    }

    // This would fetch compatible add-ons from the add-on repository
    // For now, return empty array
    res.json({
      success: true,
      data: { compatibleAddOns: [] },
    });
  }
);

export default router;
