/**
 * PricingEngine Unit Tests
 * Tests for dynamic pricing algorithm
 */

import { PricingEngine } from '../src/services/PricingEngine';
import { SubscriptionPlan } from '../src/models/SubscriptionPlan';
import { AddOn } from '../src/models/AddOn';
import { BillingInterval, AddOnType } from '../../shared/types';

// Mock repositories
const mockPlanRepository = {
  findById: jest.fn(),
};

const mockAddOnRepository = {
  findById: jest.fn(),
};

describe('PricingEngine', () => {
  let pricingEngine: PricingEngine;

  beforeEach(() => {
    pricingEngine = new PricingEngine(mockPlanRepository, mockAddOnRepository);
    jest.clearAllMocks();
  });

  describe('Plan Pricing', () => {
    it('should calculate basic plan price correctly', async () => {
      const plan = SubscriptionPlan.createStarterPlan();
      mockPlanRepository.findById.mockResolvedValue(plan);

      const price = await pricingEngine.calculatePlanPrice(
        plan.id,
        BillingInterval.MONTHLY,
        1
      );

      expect(price).toBe(29);
    });

    it('should apply annual discount correctly', async () => {
      const plan = SubscriptionPlan.createStarterPlan();
      mockPlanRepository.findById.mockResolvedValue(plan);

      const monthlyPrice = await pricingEngine.calculatePlanPrice(
        plan.id,
        BillingInterval.MONTHLY,
        1
      );
      const annualPrice = await pricingEngine.calculatePlanPrice(
        plan.id,
        BillingInterval.ANNUAL,
        1
      );

      // Annual should be ~15% cheaper than monthly * 12
      const expectedAnnual = monthlyPrice * 12 * 0.85;
      expect(annualPrice).toBeCloseTo(expectedAnnual, 2);
    });

    it('should apply quarterly discount correctly', async () => {
      const plan = SubscriptionPlan.createStarterPlan();
      mockPlanRepository.findById.mockResolvedValue(plan);

      const monthlyPrice = await pricingEngine.calculatePlanPrice(
        plan.id,
        BillingInterval.MONTHLY,
        1
      );
      const quarterlyPrice = await pricingEngine.calculatePlanPrice(
        plan.id,
        BillingInterval.QUARTERLY,
        1
      );

      // Quarterly should be ~5% cheaper than monthly * 3
      const expectedQuarterly = monthlyPrice * 3 * 0.95;
      expect(quarterlyPrice).toBeCloseTo(expectedQuarterly, 2);
    });
  });

  describe('Volume Discounts', () => {
    it('should apply volume discounts correctly', () => {
      const discount1 = pricingEngine.getVolumeDiscount(1, 1);
      const discount5 = pricingEngine.getVolumeDiscount(1, 5);
      const discount20 = pricingEngine.getVolumeDiscount(1, 20);
      const discount100 = pricingEngine.getVolumeDiscount(1, 100);

      expect(discount1).toBe(0); // No discount for single unit
      expect(discount5).toBeGreaterThan(0); // Some discount for 5 units
      expect(discount20).toBeGreaterThan(discount5); // More discount for 20 units
      expect(discount100).toBeGreaterThan(discount20); // Even more for 100 units
    });

    it('should calculate tiered pricing correctly', async () => {
      const plan = SubscriptionPlan.createStarterPlan();
      plan.setVolumeTiers([
        { upTo: 5, unitPrice: 1.0 },
        { upTo: 10, unitPrice: 0.9 },
        { upTo: Infinity, unitPrice: 0.8 },
      ]);
      mockPlanRepository.findById.mockResolvedValue(plan);

      const price1 = await pricingEngine.calculatePlanPrice(
        plan.id,
        BillingInterval.MONTHLY,
        3
      );
      const price2 = await pricingEngine.calculatePlanPrice(
        plan.id,
        BillingInterval.MONTHLY,
        7
      );
      const price3 = await pricingEngine.calculatePlanPrice(
        plan.id,
        BillingInterval.MONTHLY,
        15
      );

      // 3 units at full price
      expect(price1).toBe(29 * 3);

      // 7 units with some discount
      expect(price2).toBeLessThan(29 * 7);

      // 15 units with more discount
      expect(price3).toBeLessThan(price2 * (15 / 7));
    });
  });

  describe('Add-On Pricing', () => {
    it('should calculate add-on price correctly', async () => {
      const addOn = AddOn.createUserAddOn(10);
      mockAddOnRepository.findById.mockResolvedValue(addOn);

      const price = await pricingEngine.calculateAddOnPrice(addOn.id, 5);

      expect(price).toBe(50); // 5 users × $10
    });

    it('should respect included quantity', async () => {
      const addOn = new AddOn({
        name: 'Test Add-on',
        slug: 'test-addon',
        price: 10,
        type: AddOnType.FEATURE,
        includedQuantity: 3,
      });
      mockAddOnRepository.findById.mockResolvedValue(addOn);

      const price1 = await pricingEngine.calculateAddOnPrice(addOn.id, 2);
      const price2 = await pricingEngine.calculateAddOnPrice(addOn.id, 5);

      expect(price1).toBe(0); // Within included quantity
      expect(price2).toBe(20); // 2 extra × $10
    });
  });

  describe('Annual Savings Calculation', () => {
    it('should calculate annual savings correctly', () => {
      const monthlyPrice = 100;
      const savings = pricingEngine.getAnnualDiscount(monthlyPrice);

      // Annual = monthly × 12 × 0.85
      // Savings = monthly × 12 - annual
      const expectedSavings = monthlyPrice * 12 * 0.15;
      expect(savings).toBeCloseTo(expectedSavings, 2);
    });
  });

  describe('Proration', () => {
    it('should calculate proration correctly', () => {
      const currentPrice = 100;
      const newPrice = 150;
      const daysRemaining = 15;
      const daysInPeriod = 30;

      const proration = pricingEngine.calculateProration(
        currentPrice,
        newPrice,
        daysRemaining,
        daysInPeriod
      );

      // Credit = (100 / 30) × 15 = 50
      expect(proration.credit).toBeCloseTo(50, 2);

      // Charge = (150 / 30) × 15 = 75
      expect(proration.charge).toBeCloseTo(75, 2);

      // Net = 75 - 50 = 25
      expect(proration.netAmount).toBeCloseTo(25, 2);
    });
  });

  describe('Error Handling', () => {
    it('should throw error for non-existent plan', async () => {
      mockPlanRepository.findById.mockResolvedValue(null);

      await expect(
        pricingEngine.calculatePlanPrice('non-existent', BillingInterval.MONTHLY, 1)
      ).rejects.toThrow('Plan not found');
    });

    it('should throw error for non-existent add-on', async () => {
      mockAddOnRepository.findById.mockResolvedValue(null);

      await expect(
        pricingEngine.calculateAddOnPrice('non-existent', 1)
      ).rejects.toThrow('Add-on not found');
    });
  });
});
