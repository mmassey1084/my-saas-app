/**
 * PromotionEngine Unit Tests
 * Tests for promotion rules engine with conflict resolution
 */

import { PromotionEngine } from '../src/services/PromotionEngine';
import { PromotionType, PromotionTarget, IPromotion, IPricingContext } from '../../shared/types';

describe('PromotionEngine', () => {
  let promotionEngine: PromotionEngine;

  beforeEach(() => {
    promotionEngine = new PromotionEngine({
      maxDiscountPercent: 50,
      allowStacking: true,
    });
  });

  // Helper to create test promotions
const createPromotion = (overrides: Partial<IPromotion> = {}): IPromotion => {
  const now = new Date();

  const base: IPromotion = {
    id: "promo-" + Math.random().toString(36).substr(2, 9),
    name: "Test Promotion",
    description: "Test",
    type: PromotionType.PERCENTAGE,
    target: PromotionTarget.CART,
    value: 10,
    priority: 0,
    stackable: true,
    usageLimit: undefined,
    usageCount: 0,
    startDate: new Date(Date.now() - 1000), // Started 1 second ago
    // endDate is optional
    requiresCoupon: false,
    newCustomersOnly: false,
    appliesTo: [],
    createdAt: now,
    updatedAt: now,
  };

  return {
    ...base,
    ...overrides,

    // Prevent required Date fields from becoming undefined
    createdAt: overrides.createdAt ?? base.createdAt,
    updatedAt: overrides.updatedAt ?? base.updatedAt,
    startDate: overrides.startDate ?? base.startDate,
  };
};


  const createContext = (overrides: Partial<IPricingContext> = {}): IPricingContext => ({
    accountId: 'acc-123',
    billingInterval: 'monthly' as any,
    isNewCustomer: false,
    ...overrides,
  });

  describe('Promotion Evaluation', () => {
    it('should evaluate active promotion as eligible', () => {
      const promotion = createPromotion();
      const context = createContext();

      const eligible = promotionEngine.evaluatePromotions(context, [promotion]);

      expect(eligible[0].eligible).toBe(true);
      expect(eligible[0].promotion.id).toBe(promotion.id);
    });

    it('should reject expired promotion', () => {
      const promotion = createPromotion({
        endDate: new Date(Date.now() - 1000), // Expired 1 second ago
      });
      const context = createContext();

      const eligible = promotionEngine.evaluatePromotions(context, [promotion]);

      expect(eligible[0].eligible).toBe(false);
      expect(eligible[0].reason).toContain('not active');
    });

    it('should reject promotion with reached usage limit', () => {
      const promotion = createPromotion({
        usageLimit: 10,
        usageCount: 10,
      });
      const context = createContext();

      const eligible = promotionEngine.evaluatePromotions(context, [promotion]);

      expect(eligible[0].eligible).toBe(false);
      expect(eligible[0].reason).toContain('usage limit');
    });

    it('should reject new customer only promotion for existing customers', () => {
      const promotion = createPromotion({
        newCustomersOnly: true,
      });
      const context = createContext({ isNewCustomer: false });

      const eligible = promotionEngine.evaluatePromotions(context, [promotion]);

      expect(eligible[0].eligible).toBe(false);
      expect(eligible[0].reason).toContain('new customers');
    });

    it('should allow new customer only promotion for new customers', () => {
      const promotion = createPromotion({
        newCustomersOnly: true,
      });
      const context = createContext({ isNewCustomer: true });

      const eligible = promotionEngine.evaluatePromotions(context, [promotion]);

      expect(eligible[0].eligible).toBe(true);
    });
  });

  describe('Discount Calculation', () => {
    it('should calculate percentage discount correctly', () => {
      const promotion = createPromotion({
        type: PromotionType.PERCENTAGE,
        value: 20, // 20% off
      });
      const eligible = { promotion, eligible: true, estimatedDiscount: 20 };

      const discounts = promotionEngine.applyPromotions(100, [eligible]);

      expect(discounts[0].amount).toBe(20);
    });

    it('should calculate fixed amount discount correctly', () => {
      const promotion = createPromotion({
        type: PromotionType.FIXED_AMOUNT,
        value: 15, // $15 off
      });
      const eligible = { promotion, eligible: true, estimatedDiscount: 15 };

      const discounts = promotionEngine.applyPromotions(100, [eligible]);

      expect(discounts[0].amount).toBe(15);
    });

    it('should not exceed max discount amount', () => {
      const promotion = createPromotion({
        type: PromotionType.PERCENTAGE,
        value: 100, // 100% off
        maxDiscountAmount: 30, // But max $30
      });
      const eligible = { promotion, eligible: true, estimatedDiscount: 100 };

      const discounts = promotionEngine.applyPromotions(100, [eligible]);

      expect(discounts[0].amount).toBe(30);
    });

    it('should not exceed global max discount percent', () => {
      const promotion = createPromotion({
        type: PromotionType.PERCENTAGE,
        value: 80, // 80% off
      });
      const eligible = { promotion, eligible: true, estimatedDiscount: 80 };

      const discounts = promotionEngine.applyPromotions(100, [eligible]);

      // Max is 50%, so discount should be 50
      expect(discounts[0].amount).toBe(50);
    });
  });

  describe('Conflict Resolution', () => {
    it('should prioritize higher priority promotions', () => {
      const lowPriority = createPromotion({
        priority: 1,
        value: 10,
      });
      const highPriority = createPromotion({
        priority: 10,
        value: 20,
      });

      const eligible = [
        { promotion: lowPriority, eligible: true, estimatedDiscount: 10 },
        { promotion: highPriority, eligible: true, estimatedDiscount: 20 },
      ];

      const resolved = promotionEngine.resolveConflicts(eligible);

      expect(resolved.selected[0].promotion.id).toBe(highPriority.id);
    });

    it('should reject non-stackable promotions when one is already selected', () => {
      const stackable = createPromotion({
        priority: 10,
        stackable: true,
        value: 10,
      });
      const nonStackable = createPromotion({
        priority: 5,
        stackable: false,
        value: 20,
      });

      const eligible = [
        { promotion: stackable, eligible: true, estimatedDiscount: 10 },
        { promotion: nonStackable, eligible: true, estimatedDiscount: 20 },
      ];

      const resolved = promotionEngine.resolveConflicts(eligible);

      // Non-stackable has lower priority, so it should be rejected
      expect(resolved.selected.length).toBe(1);
      expect(resolved.selected[0].promotion.id).toBe(stackable.id);
    });

    it('should allow multiple stackable promotions', () => {
      const promotion1 = createPromotion({
        priority: 10,
        stackable: true,
        value: 10,
      });
      const promotion2 = createPromotion({
        priority: 5,
        stackable: true,
        value: 5,
      });

      const eligible = [
        { promotion: promotion1, eligible: true, estimatedDiscount: 10 },
        { promotion: promotion2, eligible: true, estimatedDiscount: 5 },
      ];

      const resolved = promotionEngine.resolveConflicts(eligible);

      expect(resolved.selected.length).toBe(2);
    });
  });

  describe('Savings Calculation', () => {
    it('should calculate savings correctly', () => {
      const originalAmount = 100;
      const discountedAmount = 75;

      const savings = promotionEngine.calculateSavings(originalAmount, discountedAmount);

      expect(savings).toBe(25);
    });

    it('should return 0 for negative savings', () => {
      const originalAmount = 100;
      const discountedAmount = 120; // More expensive

      const savings = promotionEngine.calculateSavings(originalAmount, discountedAmount);

      expect(savings).toBe(0);
    });
  });

  describe('Coupon Validation', () => {
    it('should validate non-expired coupon', () => {
      const coupon = {
        id: 'coupon-1',
        code: 'TEST10',
        promotionId: 'promo-1',
        maxUses: 100,
        usageCount: 0,
        expiresAt: new Date(Date.now() + 86400000), // Expires tomorrow
        createdAt: new Date(),
      };
      const promotion = createPromotion();
      const context = createContext();

      const result = promotionEngine.validateCoupon(coupon, promotion, context);

      expect(result.valid).toBe(true);
    });

    it('should reject expired coupon', () => {
      const coupon = {
        id: 'coupon-1',
        code: 'TEST10',
        promotionId: 'promo-1',
        maxUses: 100,
        usageCount: 0,
        expiresAt: new Date(Date.now() - 86400000), // Expired yesterday
        createdAt: new Date(),
      };
      const promotion = createPromotion();
      const context = createContext();

      const result = promotionEngine.validateCoupon(coupon, promotion, context);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('expired');
    });

    it('should reject coupon with reached usage limit', () => {
      const coupon = {
        id: 'coupon-1',
        code: 'TEST10',
        promotionId: 'promo-1',
        maxUses: 100,
        usageCount: 100,
        expiresAt: undefined,
        createdAt: new Date(),
      };
      const promotion = createPromotion();
      const context = createContext();

      const result = promotionEngine.validateCoupon(coupon, promotion, context);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('usage limit');
    });
  });

  describe('Factory Methods', () => {
    it('should create percentage promotion correctly', () => {
      const promotion = PromotionEngine.createPercentagePromotion('Summer Sale', 20);

      expect(promotion.name).toBe('Summer Sale');
      expect(promotion.type).toBe(PromotionType.PERCENTAGE);
      expect(promotion.value).toBe(20);
      expect(promotion.stackable).toBe(true);
    });

    it('should create fixed amount promotion correctly', () => {
      const promotion = PromotionEngine.createFixedAmountPromotion('Welcome Discount', 50);

      expect(promotion.name).toBe('Welcome Discount');
      expect(promotion.type).toBe(PromotionType.FIXED_AMOUNT);
      expect(promotion.value).toBe(50);
      expect(promotion.stackable).toBe(true);
    });
  });
});
