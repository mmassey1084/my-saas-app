/**
 * SubscriptionPlan Model Class
 * Represents a SaaS subscription plan with pricing and feature configuration
 * Implements Strategy Pattern for different pricing strategies
 */

import { 
  ISubscriptionPlan, 
  BillingInterval, 
  ITieredPrice 
} from '../../../shared/types';

export interface IPlanFeatures {
  maxUsers?: number;
  maxProjects?: number;
  maxStorage?: number; // in MB
  apiAccess: boolean;
  prioritySupport: boolean;
  sso: boolean;
  customIntegrations: boolean;
  sla: boolean;
  [key: string]: boolean | number | undefined;
}

export class SubscriptionPlan implements ISubscriptionPlan {
  public readonly id: string;
  public name: string;
  public description: string;
  public slug: string;
  public features: string[];
  public basePrice: number;
  public billingInterval: BillingInterval;
  public tier: number;
  public isPublic: boolean;
  public maxUsers?: number;
  public maxProjects?: number;
  public maxStorage?: number;
  public trialDays: number;
  public setupFee?: number;
  public stripePriceId?: string;
  public metadata?: Record<string, unknown>;
  public readonly createdAt: Date;
  public updatedAt: Date;

  // Volume pricing tiers
  private volumeTiers: ITieredPrice[] = [];

  constructor(data: Partial<ISubscriptionPlan> & { name: string; slug: string; basePrice: number }) {
    this.id = data.id || crypto.randomUUID();
    this.name = data.name;
    this.description = data.description || '';
    this.slug = data.slug;
    this.features = data.features || [];
    this.basePrice = data.basePrice;
    this.billingInterval = data.billingInterval || BillingInterval.MONTHLY;
    this.tier = data.tier || 1;
    this.isPublic = data.isPublic ?? true;
    this.maxUsers = data.maxUsers;
    this.maxProjects = data.maxProjects;
    this.maxStorage = data.maxStorage;
    this.trialDays = data.trialDays || 14;
    this.setupFee = data.setupFee;
    this.stripePriceId = data.stripePriceId;
    this.metadata = data.metadata;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  // Static factory methods for common plan types
  public static createStarterPlan(): SubscriptionPlan {
    return new SubscriptionPlan({
      name: 'Starter',
      slug: 'starter',
      description: 'Perfect for small teams getting started',
      features: ['5 users', '10 projects', '10GB storage', 'Basic support'],
      basePrice: 29,
      billingInterval: BillingInterval.MONTHLY,
      tier: 1,
      maxUsers: 5,
      maxProjects: 10,
      maxStorage: 10240,
      trialDays: 14,
    });
  }

  public static createProfessionalPlan(): SubscriptionPlan {
    return new SubscriptionPlan({
      name: 'Professional',
      slug: 'professional',
      description: 'For growing teams with advanced needs',
      features: ['25 users', 'Unlimited projects', '100GB storage', 'Priority support', 'API access'],
      basePrice: 99,
      billingInterval: BillingInterval.MONTHLY,
      tier: 2,
      maxUsers: 25,
      maxStorage: 102400,
      trialDays: 14,
    });
  }

  public static createEnterprisePlan(): SubscriptionPlan {
    return new SubscriptionPlan({
      name: 'Enterprise',
      slug: 'enterprise',
      description: 'For large organizations with custom requirements',
      features: ['Unlimited users', 'Unlimited projects', '1TB storage', '24/7 support', 'API access', 'SSO', 'Custom integrations'],
      basePrice: 299,
      billingInterval: BillingInterval.MONTHLY,
      tier: 3,
      maxStorage: 1048576,
      trialDays: 30,
    });
  }

  // Pricing Methods
  public getPrice(quantity: number = 1, interval?: BillingInterval): number {
    const basePrice = this.calculateVolumePrice(quantity);
    const targetInterval = interval || this.billingInterval;
    
    if (targetInterval === BillingInterval.ANNUAL && this.billingInterval !== BillingInterval.ANNUAL) {
      return this.applyAnnualDiscount(basePrice);
    }
    
    return basePrice;
  }

  public getAnnualPrice(quantity: number = 1): number {
    const monthlyPrice = this.getPrice(quantity, BillingInterval.MONTHLY);
    return monthlyPrice * 12;
  }

  public getAnnualSavings(quantity: number = 1): number {
    const monthlyTotal = this.getPrice(quantity, BillingInterval.MONTHLY) * 12;
    const annualPrice = this.getPrice(quantity, BillingInterval.ANNUAL);
    return monthlyTotal - annualPrice;
  }

  public getSetupFee(): number {
    return this.setupFee || 0;
  }

  public getTotalInitialCost(quantity: number = 1, interval?: BillingInterval): number {
    return this.getSetupFee() + this.getPrice(quantity, interval);
  }

  // Volume Pricing
  public setVolumeTiers(tiers: ITieredPrice[]): void {
    this.volumeTiers = tiers.sort((a, b) => a.upTo - b.upTo);
  }

  private calculateVolumePrice(quantity: number): number {
    if (this.volumeTiers.length === 0) {
      return this.basePrice * quantity;
    }

    let totalPrice = 0;
    let remainingQuantity = quantity;
    let previousUpTo = 0;

    for (const tier of this.volumeTiers) {
      if (remainingQuantity <= 0) break;

      const tierQuantity = Math.min(remainingQuantity, tier.upTo - previousUpTo);
      totalPrice += tierQuantity * tier.unitPrice;
      remainingQuantity -= tierQuantity;
      previousUpTo = tier.upTo;
    }

    // Any remaining quantity uses the last tier price or base price
    if (remainingQuantity > 0) {
      const lastTier = this.volumeTiers[this.volumeTiers.length - 1];
      totalPrice += remainingQuantity * lastTier.unitPrice;
    }

    return totalPrice;
  }

  // Annual Discount (typically 15-20%)
  private applyAnnualDiscount(monthlyPrice: number): number {
    const annualMultiplier = 0.85; // 15% discount
    return Math.round(monthlyPrice * 12 * annualMultiplier * 100) / 100;
  }

  // Feature Methods
  public hasFeature(featureName: string): boolean {
    return this.features.some(f => f.toLowerCase().includes(featureName.toLowerCase()));
  }

  public addFeature(feature: string): void {
    if (!this.features.includes(feature)) {
      this.features.push(feature);
      this.markUpdated();
    }
  }

  public removeFeature(feature: string): void {
    const index = this.features.indexOf(feature);
    if (index > -1) {
      this.features.splice(index, 1);
      this.markUpdated();
    }
  }

  // Limit Checking
  public checkUserLimit(currentUsers: number): { allowed: boolean; remaining: number } {
    if (this.maxUsers === undefined) {
      return { allowed: true, remaining: Infinity };
    }
    return {
      allowed: currentUsers < this.maxUsers,
      remaining: Math.max(0, this.maxUsers - currentUsers),
    };
  }

  public checkProjectLimit(currentProjects: number): { allowed: boolean; remaining: number } {
    if (this.maxProjects === undefined) {
      return { allowed: true, remaining: Infinity };
    }
    return {
      allowed: currentProjects < this.maxProjects,
      remaining: Math.max(0, this.maxProjects - currentProjects),
    };
  }

  public checkStorageLimit(currentStorage: number): { allowed: boolean; remaining: number } {
    if (this.maxStorage === undefined) {
      return { allowed: true, remaining: Infinity };
    }
    return {
      allowed: currentStorage < this.maxStorage,
      remaining: Math.max(0, this.maxStorage - currentStorage),
    };
  }

  // Comparison Methods
  public isHigherTierThan(other: SubscriptionPlan): boolean {
    return this.tier > other.tier;
  }

  public canUpgradeTo(other: SubscriptionPlan): boolean {
    return other.tier > this.tier;
  }

  public canDowngradeTo(other: SubscriptionPlan): boolean {
    return other.tier < this.tier;
  }

  public getUpgradePath(other: SubscriptionPlan): 'upgrade' | 'downgrade' | 'same' {
    if (other.tier > this.tier) return 'upgrade';
    if (other.tier < this.tier) return 'downgrade';
    return 'same';
  }

  // Plan Modification
  public updatePricing(basePrice: number, setupFee?: number): void {
    this.basePrice = basePrice;
    if (setupFee !== undefined) {
      this.setupFee = setupFee;
    }
    this.markUpdated();
  }

  public updateDescription(description: string): void {
    this.description = description;
    this.markUpdated();
  }

  public setVisibility(isPublic: boolean): void {
    this.isPublic = isPublic;
    this.markUpdated();
  }

  public setStripePriceId(priceId: string): void {
    this.stripePriceId = priceId;
    this.markUpdated();
  }

  // Trial Management
  public extendTrial(days: number): void {
    this.trialDays = days;
    this.markUpdated();
  }

  public hasTrial(): boolean {
    return this.trialDays > 0;
  }

  // Utility Methods
  public getDisplayPrice(interval?: BillingInterval): string {
    const price = this.getPrice(1, interval);
    const targetInterval = interval || this.billingInterval;
    return `$${price}/${targetInterval}`;
  }

  public toJSON(): ISubscriptionPlan {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      slug: this.slug,
      features: this.features,
      basePrice: this.basePrice,
      billingInterval: this.billingInterval,
      tier: this.tier,
      isPublic: this.isPublic,
      maxUsers: this.maxUsers,
      maxProjects: this.maxProjects,
      maxStorage: this.maxStorage,
      trialDays: this.trialDays,
      setupFee: this.setupFee,
      metadata: this.metadata,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      stripePriceId: this.stripePriceId,
    };
  }

  private markUpdated(): void {
    this.updatedAt = new Date();
  }
}

// Plan Builder for complex plan creation
export class SubscriptionPlanBuilder {
  private name: string = '';
  private slug: string = '';
  private description: string = '';
  private basePrice: number = 0;
  private billingInterval: BillingInterval = BillingInterval.MONTHLY;
  private tier: number = 1;
  private features: string[] = [];
  private maxUsers?: number;
  private maxProjects?: number;
  private maxStorage?: number;
  private trialDays: number = 14;
  private setupFee?: number;

  public setName(name: string): this {
    this.name = name;
    return this;
  }

  public setSlug(slug: string): this {
    this.slug = slug;
    return this;
  }

  public setDescription(description: string): this {
    this.description = description;
    return this;
  }

  public setPrice(basePrice: number, setupFee?: number): this {
    this.basePrice = basePrice;
    this.setupFee = setupFee;
    return this;
  }

  public setBillingInterval(interval: BillingInterval): this {
    this.billingInterval = interval;
    return this;
  }

  public setTier(tier: number): this {
    this.tier = tier;
    return this;
  }

  public addFeature(feature: string): this {
    this.features.push(feature);
    return this;
  }

  public setLimits(limits: { maxUsers?: number; maxProjects?: number; maxStorage?: number }): this {
    this.maxUsers = limits.maxUsers;
    this.maxProjects = limits.maxProjects;
    this.maxStorage = limits.maxStorage;
    return this;
  }

  public setTrialDays(days: number): this {
    this.trialDays = days;
    return this;
  }

  public build(): SubscriptionPlan {
    if (!this.name || !this.slug || this.basePrice <= 0) {
      throw new Error('Name, slug, and positive base price are required');
    }

    return new SubscriptionPlan({
      name: this.name,
      slug: this.slug,
      description: this.description,
      basePrice: this.basePrice,
      billingInterval: this.billingInterval,
      tier: this.tier,
      features: this.features,
      maxUsers: this.maxUsers,
      maxProjects: this.maxProjects,
      maxStorage: this.maxStorage,
      trialDays: this.trialDays,
      setupFee: this.setupFee,
    });
  }
}
