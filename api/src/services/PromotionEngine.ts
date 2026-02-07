/**
 * PromotionEngine - Promotion Rules Engine
 * Implements priority-based promotion evaluation, conflict resolution, and max discount caps
 * 
 * ALGORITHM EXPLANATION:
 * ---------------------
 * Time Complexity: O(n log n) where n = number of promotions
 *   - Sorting by priority: O(n log n)
 *   - Evaluating each promotion: O(n)
 *   - Conflict resolution: O(n)
 * 
 * Space Complexity: O(n) for storing eligible promotions
 * 
 * CONFLICT RESOLUTION STRATEGY:
 * 1. Sort promotions by priority (highest first)
 * 2. Evaluate each promotion against context (eligibility check)
 * 3. Apply non-stackable promotions first (highest priority wins)
 * 4. For stackable promotions, apply sequentially up to max discount cap
 * 5. If promotions conflict, higher priority wins
 * 
 * MAX DISCOUNT CAP:
 * - Prevents total discount from exceeding a percentage of subtotal (default 50%)
 * - Ensures business viability while offering competitive discounts
 */

import {
  IPromotionEngine,
  IEligiblePromotion,
  IAppliedDiscount,
} from '../types';
import{
  IPromotion,
  ICoupon,
  IPricingContext,
  PromotionType,
  PromotionTarget
} from '../../../shared/types';
// Configuration for promotion engine
export interface PromotionEngineConfig {
  maxDiscountPercent: number;  // Maximum discount as % of subtotal (default 50%)
  maxDiscountAmount?: number;  // Optional absolute maximum discount
  allowStacking: boolean;      // Whether to allow stacking by default
  defaultPriority: number;     // Default priority for promotions
}

// Conflict resolution result
export interface ConflictResolutionResult {
  selected: IEligiblePromotion[];
  rejected: IEligiblePromotion[];
  reason: string;
}

export class PromotionEngine implements IPromotionEngine {
  private config: PromotionEngineConfig;

  constructor(config?: Partial<PromotionEngineConfig>) {
    this.config = {
      maxDiscountPercent: 50,
      allowStacking: true,
      defaultPriority: 0,
      ...config,
    };
  }

  // ==================== MAIN EVALUATION METHOD ====================

  /**
   * Evaluate promotions and determine which are eligible
   * Time Complexity: O(n log n) due to sorting
   */
  public evaluatePromotions(
    context: IPricingContext,
    promotions: IPromotion[]
  ): IEligiblePromotion[] {
    // Sort by priority (highest first)
    const sortedPromotions = [...promotions].sort(
      (a, b) => b.priority - a.priority
    );

    return sortedPromotions.map(promotion => this.evaluateSinglePromotion(promotion, context));
  }

  /**
   * Apply promotions to calculate final discount
   * Time Complexity: O(n) where n = number of eligible promotions
   */
  public applyPromotions(
    baseAmount: number,
    promotions: IEligiblePromotion[]
  ): IAppliedDiscount[] {
    const appliedDiscounts: IAppliedDiscount[] = [];
    let remainingAmount = baseAmount;
    let totalDiscount = 0;

    // Filter to only eligible promotions
    const eligiblePromotions = promotions.filter(p => p.eligible);

    // Resolve conflicts
    const resolved = this.resolveConflicts(eligiblePromotions);

    // Apply promotions in priority order
    for (const eligible of resolved.selected) {
      // Check max discount cap
      const maxAllowedDiscount = this.calculateMaxDiscount(baseAmount);
      if (totalDiscount >= maxAllowedDiscount) {
        break;
      }

      // Calculate discount for this promotion
      let discount = this.calculateDiscountAmount(
        eligible.promotion,
        remainingAmount
      );

      // Cap discount to not exceed maximum
      const remainingAllowed = maxAllowedDiscount - totalDiscount;
      discount = Math.min(discount, remainingAllowed);

      // Apply the discount
      if (discount > 0) {
        appliedDiscounts.push({
          promotionId: eligible.promotion.id,
          name: eligible.promotion.name,
          amount: Math.round(discount * 100) / 100,
          type: eligible.promotion.type,
        });

        totalDiscount += discount;
        remainingAmount = Math.max(0, remainingAmount - discount);
      }
    }

    return appliedDiscounts;
  }

  // ==================== SINGLE PROMOTION EVALUATION ====================

  private evaluateSinglePromotion(
    promotion: IPromotion,
    context: IPricingContext
  ): IEligiblePromotion {
    // Check if promotion is active
    if (!this.isPromotionActive(promotion)) {
      return {
        promotion,
        eligible: false,
        reason: 'Promotion is not active',
        estimatedDiscount: 0,
      };
    }

    // Check usage limit
    if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
      return {
        promotion,
        eligible: false,
        reason: 'Promotion usage limit reached',
        estimatedDiscount: 0,
      };
    }

    // Check new customer restriction
    if (promotion.newCustomersOnly && !context.isNewCustomer) {
      return {
        promotion,
        eligible: false,
        reason: 'Promotion is for new customers only',
        estimatedDiscount: 0,
      };
    }

    // Check minimum purchase amount
    if (promotion.minPurchaseAmount) {
      // This would need the cart subtotal passed in context
      // For now, assume it's checked elsewhere
    }

    // Check if promotion applies to items in cart
    if (promotion.appliesTo.length > 0) {
      const applicableItems = this.getApplicableItems(context, promotion);
      if (applicableItems.length === 0) {
        return {
          promotion,
          eligible: false,
          reason: 'Promotion does not apply to any items in cart',
          estimatedDiscount: 0,
        };
      }
    }

    // Check coupon code if required
    if (promotion.requiresCoupon) {
      // Coupon validation is handled separately
      if (!context.couponCode) {
        return {
          promotion,
          eligible: false,
          reason: 'Coupon code required',
          estimatedDiscount: 0,
        };
      }
    }

    // Calculate estimated discount
    const estimatedDiscount = this.estimateDiscount(promotion, context);

    return {
      promotion,
      eligible: true,
      estimatedDiscount,
    };
  }

  // ==================== CONFLICT RESOLUTION ====================

  /**
   * Resolve conflicts between promotions
   * Strategy: Higher priority wins, non-stackable promotions exclude lower priority ones
   */
  public resolveConflicts(
    promotions: IEligiblePromotion[]
  ): ConflictResolutionResult {
    const selected: IEligiblePromotion[] = [];
    const rejected: IEligiblePromotion[] = [];

    // Sort by priority (already sorted, but ensure)
    const sorted = [...promotions].sort((a, b) => 
      b.promotion.priority - a.promotion.priority
    );

    let hasNonStackableApplied = false;

    for (const eligible of sorted) {
      if (!eligible.eligible) {
        rejected.push(eligible);
        continue;
      }

      // If a non-stackable promotion has been applied, reject subsequent ones
      if (hasNonStackableApplied && !eligible.promotion.stackable) {
        rejected.push({
          ...eligible,
          eligible: false,
          reason: 'Non-stackable promotion with higher priority already applied',
        });
        continue;
      }

      // If this promotion is non-stackable, mark it
      if (!eligible.promotion.stackable) {
        hasNonStackableApplied = true;
      }

      selected.push(eligible);
    }

    return {
      selected,
      rejected,
      reason: hasNonStackableApplied 
        ? 'Non-stackable promotion applied, lower priority promotions excluded'
        : 'All eligible stackable promotions applied',
    };
  }

  // ==================== DISCOUNT CALCULATIONS ====================

  private calculateDiscountAmount(
    promotion: IPromotion,
    amount: number
  ): number {
    let discount = 0;

    switch (promotion.type) {
      case PromotionType.PERCENTAGE:
        discount = amount * (promotion.value / 100);
        break;

      case PromotionType.FIXED_AMOUNT:
        discount = Math.min(promotion.value, amount);
        break;

      case PromotionType.FREE_TRIAL:
        // Free trial doesn't directly discount amount
        discount = 0;
        break;

      case PromotionType.BUNDLE:
        // Bundle discount is calculated based on bundled items
        discount = amount * (promotion.value / 100);
        break;

      default:
        discount = 0;
    }

    // Apply max discount cap if set
    if (promotion.maxDiscountAmount) {
      discount = Math.min(discount, promotion.maxDiscountAmount);
    }

    return Math.max(0, discount);
  }

  private estimateDiscount(
    promotion: IPromotion,
    context: IPricingContext
  ): number {
    // This is a simplified estimation
    // In production, you'd calculate based on actual cart items
    return 0;
  }

  public calculateSavings(originalAmount: number, discountedAmount: number): number {
    return Math.max(0, originalAmount - discountedAmount);
  }

  // ==================== COUPON VALIDATION ====================

  public validateCoupon(
    coupon: ICoupon,
    promotion: IPromotion,
    context: IPricingContext
  ): { valid: boolean; error?: string } {
    // Check if coupon is expired
    if (coupon.expiresAt && new Date() > coupon.expiresAt) {
      return { valid: false, error: 'Coupon has expired' };
    }

    // Check usage limit
    if (coupon.maxUses && coupon.usageCount >= coupon.maxUses) {
      return { valid: false, error: 'Coupon usage limit reached' };
    }

    // Check if promotion is still active
    if (!this.isPromotionActive(promotion)) {
      return { valid: false, error: 'Associated promotion is no longer active' };
    }

    // Check new customer restriction
    if (promotion.newCustomersOnly && !context.isNewCustomer) {
      return { valid: false, error: 'Coupon is for new customers only' };
    }

    return { valid: true };
  }

  // ==================== UTILITY METHODS ====================

  private isPromotionActive(promotion: IPromotion): boolean {
    const now = new Date();
    
    if (now < promotion.startDate) {
      return false;
    }

    if (promotion.endDate && now > promotion.endDate) {
      return false;
    }

    return true;
  }

  private calculateMaxDiscount(baseAmount: number): number {
    const percentBasedMax = baseAmount * (this.config.maxDiscountPercent / 100);
    
    if (this.config.maxDiscountAmount) {
      return Math.min(percentBasedMax, this.config.maxDiscountAmount);
    }

    return percentBasedMax;
  }

  private getApplicableItems(
    context: IPricingContext,
    promotion: IPromotion
  ): string[] {
    const applicable: string[] = [];

    // Check plan
    if (context.planId && promotion.appliesTo.includes(context.planId)) {
      applicable.push(context.planId);
    }

    // Check add-ons
    if (context.addOnIds) {
      for (const addOnId of context.addOnIds) {
        if (promotion.appliesTo.includes(addOnId)) {
          applicable.push(addOnId);
        }
      }
    }

    return applicable;
  }

  // ==================== CONFIGURATION ====================

  public updateConfig(config: Partial<PromotionEngineConfig>): void {
    this.config = { ...this.config, ...config };
  }

  public getConfig(): PromotionEngineConfig {
    return { ...this.config };
  }

  // ==================== PROMOTION FACTORY METHODS ====================

  public static createPercentagePromotion(
    name: string,
    percent: number,
    options?: Partial<IPromotion>
  ): Omit<IPromotion, 'id' | 'createdAt' | 'updatedAt'> {
    return {
      name,
      description: `${percent}% off`,
      type: PromotionType.PERCENTAGE,
      target: PromotionTarget.CART,
      value: percent,
      maxDiscountAmount: options?.maxDiscountAmount,
      appliesTo: options?.appliesTo || [],
      priority: options?.priority || 0,
      stackable: options?.stackable ?? true,
      usageLimit: options?.usageLimit,
      usageCount: 0,
      startDate: options?.startDate || new Date(),
      endDate: options?.endDate,
      requiresCoupon: options?.requiresCoupon || false,
      newCustomersOnly: options?.newCustomersOnly || false,
      ...options,
    };
  }

  public static createFixedAmountPromotion(
    name: string,
    amount: number,
    options?: Partial<IPromotion>
  ): Omit<IPromotion, 'id' | 'createdAt' | 'updatedAt'> {
    return {
      name,
      description: `$${amount} off`,
      type: PromotionType.FIXED_AMOUNT,
      target: PromotionTarget.CART,
      value: amount,
      appliesTo: options?.appliesTo || [],
      priority: options?.priority || 0,
      stackable: options?.stackable ?? true,
      usageLimit: options?.usageLimit,
      usageCount: 0,
      startDate: options?.startDate || new Date(),
      endDate: options?.endDate,
      requiresCoupon: options?.requiresCoupon || false,
      newCustomersOnly: options?.newCustomersOnly || false,
      ...options,
    };
  }
}

// Promotion Rule Interface for custom rules
export interface IPromotionRule {
  evaluate(context: IPricingContext): boolean;
  getErrorMessage(): string;
}

// Example: Minimum Purchase Rule
export class MinimumPurchaseRule implements IPromotionRule {
  constructor(private minAmount: number) {}

  evaluate(context: IPricingContext): boolean {
    // Would need cart total in context
    return true; // Placeholder
  }

  getErrorMessage(): string {
    return `Minimum purchase of $${this.minAmount} required`;
  }
}

// Promotion Engine Factory
export class PromotionEngineFactory {
  public static create(config?: Partial<PromotionEngineConfig>): PromotionEngine {
    return new PromotionEngine(config);
  }
}
