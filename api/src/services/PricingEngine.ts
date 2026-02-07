/**
 * PricingEngine - Dynamic Pricing Algorithm
 * Implements tiered pricing, volume discounts, annual discounts, and add-on bundling
 * Follows Strategy Pattern for different pricing strategies
 *
 * ALGORITHM EXPLANATION:
 * ---------------------
 * Time Complexity: O(n + m) where n = number of volume tiers, m = number of add-ons
 * Space Complexity: O(1) for calculations, O(m) for result storage
 *
 * The pricing algorithm works in stages:
 * 1. Calculate base plan price with volume tiers
 * 2. Apply billing interval multiplier (annual = 0.85x monthly x 12)
 * 3. Calculate add-on prices with their own volume tiers
 * 4. Apply bundle discounts for add-on combinations
 * 5. Apply promotions (handled by PromotionEngine)
 * 6. Calculate tax (handled by TaxCalculator)
 */

import { IPricingEngine } from "../types";

import {
  IPricingContext,
  IPricingBreakdown,
  IDiscountBreakdown,
  ITieredPrice,
  BillingInterval,
  ISubscriptionPlan,
  IAddOn,
  PromotionType, 
} from "../../../shared/types";

// Volume tier configuration
export interface VolumeTierConfig {
  planTiers: ITieredPrice[];
  addOnTiers: Map<string, ITieredPrice[]>;
}

// Bundle discount configuration
export interface BundleConfig {
  addOnCombinations: string[][];
  discountPercent: number;
}

export class PricingEngine implements IPricingEngine {
  private planRepository: {
    findById(id: string): Promise<ISubscriptionPlan | null>;
  };
  private addOnRepository: { findById(id: string): Promise<IAddOn | null> };
  private volumeTiers: Map<string, ITieredPrice[]> = new Map();
  private bundleConfigs: BundleConfig[] = [];

  // Annual discount percentage (15% = 0.15)
  private readonly ANNUAL_DISCOUNT = 0.15;

  // Quarterly discount percentage (5% = 0.05)
  private readonly QUARTERLY_DISCOUNT = 0.05;

  constructor(
    planRepository: { findById(id: string): Promise<ISubscriptionPlan | null> },
    addOnRepository: { findById(id: string): Promise<IAddOn | null> }
  ) {
    this.planRepository = planRepository;
    this.addOnRepository = addOnRepository;
    this.initializeDefaultTiers();
  }

  private initializeDefaultTiers(): void {
    // Default volume tiers for plans (quantity -> price per unit)
    this.volumeTiers.set("default_plan", [
      { upTo: 1, unitPrice: 1.0 }, // 0-1: 100% of base price
      { upTo: 5, unitPrice: 0.9 }, // 2-5: 10% discount
      { upTo: 20, unitPrice: 0.8 }, // 6-20: 20% discount
      { upTo: 50, unitPrice: 0.7 }, // 21-50: 30% discount
      { upTo: 100, unitPrice: 0.6 }, // 51-100: 40% discount
      { upTo: Infinity, unitPrice: 0.5 }, // 100+: 50% discount
    ]);

    // Default volume tiers for add-ons
    this.volumeTiers.set("default_addon", [
      { upTo: 10, unitPrice: 1.0 },
      { upTo: 50, unitPrice: 0.9 },
      { upTo: 100, unitPrice: 0.8 },
      { upTo: Infinity, unitPrice: 0.7 },
    ]);
  }

  // ==================== MAIN PRICING METHOD ====================

  public async calculatePrice(
    context: IPricingContext
  ): Promise<IPricingBreakdown> {
    const breakdown: IPricingBreakdown = {
      subtotal: 0,
      planPrice: 0,
      addOnPrices: {},
      discounts: [],
      taxAmount: 0,
      total: 0,
      currency: "USD",
      billingInterval: context.billingInterval,
    };

    // Step 1: Calculate plan price
    if (context.planId) {
      breakdown.planPrice = await this.calculatePlanPrice(
        context.planId,
        context.billingInterval,
        context.quantities?.[context.planId] || 1
      );
      breakdown.subtotal += breakdown.planPrice;
    }

    // Step 2: Calculate add-on prices
    if (context.addOnIds && context.addOnIds.length > 0) {
      for (const addOnId of context.addOnIds) {
        const quantity = context.quantities?.[addOnId] || 1;
        const addOnPrice = await this.calculateAddOnPrice(addOnId, quantity);
        breakdown.addOnPrices[addOnId] = addOnPrice;
        breakdown.subtotal += addOnPrice;
      }
    }

    // Step 3: Apply bundle discounts
    const bundleDiscount = this.calculateBundleDiscount(
      context.addOnIds || [],
      breakdown.addOnPrices
    );

    if (bundleDiscount > 0) {
      const bundleLine: IDiscountBreakdown = {
        promotionId: "bundle",
        name: "Bundle Discount",
        amount: bundleDiscount,
        type: PromotionType.BUNDLE, 
      };

      breakdown.discounts.push(bundleLine);
    }

    // Step 4: Calculate annual savings
    if (context.billingInterval === BillingInterval.ANNUAL && context.planId) {
      const monthlyPrice = await this.calculatePlanPrice(
        context.planId,
        BillingInterval.MONTHLY,
        context.quantities?.[context.planId] || 1
      );
      const annualWithoutDiscount = monthlyPrice * 12;
      breakdown.annualSavings = annualWithoutDiscount - breakdown.planPrice;
    }

    // Step 5: Calculate total (before tax)
    const totalDiscounts = breakdown.discounts.reduce(
      (sum, d) => sum + d.amount,
      0
    );
    breakdown.total = breakdown.subtotal - totalDiscounts;

    return breakdown;
  }

  // ==================== PLAN PRICING ====================

  public async calculatePlanPrice(
    planId: string,
    billingInterval: string,
    quantity: number = 1
  ): Promise<number> {
    const plan = await this.planRepository.findById(planId);
    if (!plan) {
      throw new Error(`Plan not found: ${planId}`);
    }

    // Get base price with volume discount
    let price = this.applyVolumeDiscount(
      plan.basePrice,
      quantity,
      this.volumeTiers.get("default_plan") || []
    );

    // Apply billing interval multiplier
    price = this.applyBillingIntervalMultiplier(
      price,
      billingInterval as BillingInterval
    );

    // Add setup fee (one-time, not affected by interval)
    if (plan.setupFee && billingInterval !== BillingInterval.MONTHLY) {
      // Setup fee is only charged on first payment
      // For monthly, it's included in the base calculation
    }

    return Math.round(price * 100) / 100; // Round to 2 decimal places
  }

  // ==================== ADD-ON PRICING ====================

  public async calculateAddOnPrice(
    addOnId: string,
    quantity: number = 1
  ): Promise<number> {
    const addOn = await this.addOnRepository.findById(addOnId);
    if (!addOn) {
      throw new Error(`Add-on not found: ${addOnId}`);
    }

    // Check for included quantity
    const effectiveQuantity = Math.max(
      0,
      quantity - (addOn.includedQuantity || 0)
    );
    if (effectiveQuantity === 0) {
      return 0;
    }

    // Get tiers specific to this add-on or use defaults
    const tiers =
      this.volumeTiers.get(addOnId) || this.volumeTiers.get("default_addon") || [];

    // Apply volume discount
    let price = this.applyVolumeDiscount(addOn.price, effectiveQuantity, tiers);

    return Math.round(price * 100) / 100;
  }

  // ==================== VOLUME DISCOUNT ALGORITHM ====================

  /**
   * Apply volume discount using tiered pricing
   * Algorithm: O(n) where n = number of tiers
   *
   * Example with tiers: [1: $10, 5: $9, 10: $8]
   * Quantity 7: (1 × $10) + (4 × $9) + (2 × $8) = $10 + $36 + $16 = $62
   */
  public getVolumeDiscount(tier: number, quantity: number): number {
    const tiers = this.volumeTiers.get("default_plan") || [];
    const applicableTier =
      tiers.find((t) => quantity <= t.upTo) || tiers[tiers.length - 1];
    return applicableTier ? 1 - applicableTier.unitPrice : 0;
  }

  private applyVolumeDiscount(
    basePrice: number,
    quantity: number,
    tiers: ITieredPrice[]
  ): number {
    if (!tiers || tiers.length === 0) {
      return basePrice * quantity;
    }

    // Sort tiers by upTo value
    const sortedTiers = [...tiers].sort((a, b) => a.upTo - b.upTo);

    let totalPrice = 0;
    let remainingQuantity = quantity;
    let previousUpTo = 0;

    for (const tier of sortedTiers) {
      if (remainingQuantity <= 0) break;

      const tierCapacity =
        tier.upTo === Infinity
          ? remainingQuantity
          : Math.min(remainingQuantity, tier.upTo - previousUpTo);

      totalPrice += tierCapacity * basePrice * tier.unitPrice;
      remainingQuantity -= tierCapacity;
      previousUpTo = tier.upTo;
    }

    return totalPrice;
  }

  // ==================== BILLING INTERVAL MULTIPLIERS ====================

  private applyBillingIntervalMultiplier(
    monthlyPrice: number,
    interval: BillingInterval
  ): number {
    switch (interval) {
      case BillingInterval.MONTHLY:
        return monthlyPrice;

      case BillingInterval.QUARTERLY:
        // 3 months with 5% discount
        return monthlyPrice * 3 * (1 - this.QUARTERLY_DISCOUNT);

      case BillingInterval.ANNUAL:
        // 12 months with 15% discount
        return monthlyPrice * 12 * (1 - this.ANNUAL_DISCOUNT);

      default:
        return monthlyPrice;
    }
  }

  public getAnnualDiscount(monthlyPrice: number): number {
    const annualWithoutDiscount = monthlyPrice * 12;
    const annualWithDiscount =
      annualWithoutDiscount * (1 - this.ANNUAL_DISCOUNT);
    return annualWithoutDiscount - annualWithDiscount;
  }

  // ==================== BUNDLE DISCOUNTS ====================

  public calculateBundleDiscount(
    addOnIds: string[],
    addOnPrices: Record<string, number>
  ): number {
    let totalDiscount = 0;

    for (const config of this.bundleConfigs) {
      // Check if all add-ons in the bundle are present
      const hasAllAddOns = config.addOnCombinations.every((combo) =>
        combo.every((id) => addOnIds.includes(id))
      );

      if (hasAllAddOns) {
        // Calculate discount on bundled add-ons
        const bundledAmount = config.addOnCombinations
          .flat()
          .reduce((sum, id) => sum + (addOnPrices[id] || 0), 0);

        totalDiscount += bundledAmount * (config.discountPercent / 100);
      }
    }

    return Math.round(totalDiscount * 100) / 100;
  }

  // ==================== CONFIGURATION METHODS ====================

  public setVolumeTiers(entityId: string, tiers: ITieredPrice[]): void {
    this.volumeTiers.set(entityId, tiers);
  }

  public addBundleConfig(config: BundleConfig): void {
    this.bundleConfigs.push(config);
  }

  public clearBundleConfigs(): void {
    this.bundleConfigs = [];
  }

  // ==================== UTILITY METHODS ====================

  public calculateProration(
    currentPrice: number,
    newPrice: number,
    daysRemaining: number,
    daysInPeriod: number = 30
  ): { credit: number; charge: number; netAmount: number } {
    const dailyRate = currentPrice / daysInPeriod;
    const credit = dailyRate * daysRemaining;

    const newDailyRate = newPrice / daysInPeriod;
    const charge = newDailyRate * daysRemaining;

    return {
      credit: Math.round(credit * 100) / 100,
      charge: Math.round(charge * 100) / 100,
      netAmount: Math.round((charge - credit) * 100) / 100,
    };
  }

  public compareIntervals(
    planId: string,
    quantity: number = 1
  ): Promise<Array<{ interval: BillingInterval; price: number; savings?: number }>> {
    const intervals = [
      BillingInterval.MONTHLY,
      BillingInterval.QUARTERLY,
      BillingInterval.ANNUAL,
    ];

    return Promise.all(
      intervals.map(async (interval) => {
        const price = await this.calculatePlanPrice(planId, interval, quantity);
        let savings: number | undefined;

        if (interval !== BillingInterval.MONTHLY) {
          const monthlyPrice = await this.calculatePlanPrice(
            planId,
            BillingInterval.MONTHLY,
            quantity
          );
          const multiplier = interval === BillingInterval.QUARTERLY ? 3 : 12;
          savings = monthlyPrice * multiplier - price;
        }

        return { interval, price, savings };
      })
    );
  }

  public formatPrice(price: number, currency: string = "USD"): string {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(price);
  }
}

// Pricing Strategy Interface for extensibility
export interface IPricingStrategy {
  calculate(context: IPricingContext): Promise<number>;
  canApply(context: IPricingContext): boolean;
}

// Example: New Customer Discount Strategy
export class NewCustomerPricingStrategy implements IPricingStrategy {
  private discountPercent: number;

  constructor(discountPercent: number = 20) {
    this.discountPercent = discountPercent;
  }

  canApply(context: IPricingContext): boolean {
    return context.isNewCustomer;
  }

  async calculate(context: IPricingContext): Promise<number> {
    // This would be called by the main engine
    // Returns the discount amount
    return 0; // Placeholder - actual implementation in PromotionEngine
  }
}

// Pricing Engine Factory
export class PricingEngineFactory {
  public static create(
    planRepository: { findById(id: string): Promise<ISubscriptionPlan | null> },
    addOnRepository: { findById(id: string): Promise<IAddOn | null> }
  ): PricingEngine {
    return new PricingEngine(planRepository, addOnRepository);
  }
}

