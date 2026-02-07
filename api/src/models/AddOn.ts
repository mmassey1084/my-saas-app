/**
 * AddOn Model Class
 * Represents an add-on product that can be purchased with subscription plans
 * Implements compatibility checking and dependency resolution
 */

import { IAddOn, BillingInterval, AddOnType } from '../../../shared/types';
import { SubscriptionPlan } from './SubscriptionPlan';

export class AddOn implements IAddOn {
  public readonly id: string;
  public name: string;
  public description: string;
  public slug: string;
  public type: AddOnType;
  public price: number;
  public billingInterval: BillingInterval;
  public unitLabel?: string;
  public includedQuantity: number;
  public maxQuantity?: number;
  public compatiblePlans: string[];
  public dependencies: string[];
  public isPublic: boolean;
  public stripePriceId?: string;
  public metadata?: Record<string, unknown>;
  public readonly createdAt: Date;
  public updatedAt: Date;

  constructor(data: Partial<IAddOn> & { name: string; slug: string; price: number; type: AddOnType }) {
    this.id = data.id || crypto.randomUUID();
    this.name = data.name;
    this.description = data.description || '';
    this.slug = data.slug;
    this.type = data.type;
    this.price = data.price;
    this.billingInterval = data.billingInterval || BillingInterval.MONTHLY;
    this.unitLabel = data.unitLabel;
    this.includedQuantity = data.includedQuantity || 0;
    this.maxQuantity = data.maxQuantity;
    this.compatiblePlans = data.compatiblePlans || [];
    this.dependencies = data.dependencies || [];
    this.isPublic = data.isPublic ?? true;
    this.stripePriceId = data.stripePriceId;
    this.metadata = data.metadata;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  // Static factory methods for common add-on types
  public static createUserAddOn(pricePerUser: number = 10): AddOn {
    return new AddOn({
      name: 'Additional Users',
      slug: 'additional-users',
      description: 'Add more users to your plan',
      type: AddOnType.FEATURE,
      price: pricePerUser,
      billingInterval: BillingInterval.MONTHLY,
      unitLabel: 'user',
      maxQuantity: 100,
      compatiblePlans: ['starter', 'professional'],
    });
  }

  public static createStorageAddOn(pricePer10GB: number = 5): AddOn {
    return new AddOn({
      name: 'Extra Storage',
      slug: 'extra-storage',
      description: 'Expand your storage capacity',
      type: AddOnType.USAGE,
      price: pricePer10GB,
      billingInterval: BillingInterval.MONTHLY,
      unitLabel: '10GB',
      maxQuantity: 50,
      compatiblePlans: ['starter', 'professional', 'enterprise'],
    });
  }

  public static createSupportAddOn(price: number = 199): AddOn {
    return new AddOn({
      name: 'Premium Support',
      slug: 'premium-support',
      description: 'Get priority support with SLA guarantees',
      type: AddOnType.SUPPORT,
      price: price,
      billingInterval: BillingInterval.MONTHLY,
      maxQuantity: 1,
      compatiblePlans: ['professional', 'enterprise'],
    });
  }

  public static createIntegrationAddOn(price: number = 49): AddOn {
    return new AddOn({
      name: 'API Rate Limit Increase',
      slug: 'api-boost',
      description: 'Higher API rate limits for intensive integrations',
      type: AddOnType.INTEGRATION,
      price: price,
      billingInterval: BillingInterval.MONTHLY,
      maxQuantity: 1,
      compatiblePlans: ['professional', 'enterprise'],
    });
  }

  // Pricing Methods
  public getPrice(quantity: number = 1): number {
    const effectiveQuantity = Math.max(0, quantity - this.includedQuantity);
    return this.price * effectiveQuantity;
  }

  public getPriceForPeriod(quantity: number = 1, months: number = 1): number {
    return this.getPrice(quantity) * months;
  }

  public getAnnualPrice(quantity: number = 1): number {
    const monthlyPrice = this.getPrice(quantity);
    // Apply annual discount (15%)
    return Math.round(monthlyPrice * 12 * 0.85 * 100) / 100;
  }

  public getDisplayPrice(): string {
    if (this.unitLabel) {
      return `$${this.price}/${this.unitLabel}/${this.billingInterval}`;
    }
    return `$${this.price}/${this.billingInterval}`;
  }

  // Quantity Management
  public validateQuantity(quantity: number): { valid: boolean; error?: string } {
    if (quantity < 0) {
      return { valid: false, error: 'Quantity cannot be negative' };
    }
    if (this.maxQuantity !== undefined && quantity > this.maxQuantity) {
      return { valid: false, error: `Maximum quantity is ${this.maxQuantity}` };
    }
    return { valid: true };
  }

  public getEffectiveQuantity(requestedQuantity: number): number {
    return Math.max(0, requestedQuantity - this.includedQuantity);
  }

  public hasIncludedQuantity(): boolean {
    return this.includedQuantity > 0;
  }

  // Compatibility Checking
  public isCompatibleWithPlan(planId: string): boolean {
    return this.compatiblePlans.length === 0 || this.compatiblePlans.includes(planId);
  }

  public isCompatibleWithPlanObject(plan: SubscriptionPlan): boolean {
    return this.isCompatibleWithPlan(plan.id) || this.isCompatibleWithPlan(plan.slug);
  }

  public addCompatiblePlan(planId: string): void {
    if (!this.compatiblePlans.includes(planId)) {
      this.compatiblePlans.push(planId);
      this.markUpdated();
    }
  }

  public removeCompatiblePlan(planId: string): void {
    const index = this.compatiblePlans.indexOf(planId);
    if (index > -1) {
      this.compatiblePlans.splice(index, 1);
      this.markUpdated();
    }
  }

  public makeUniversal(): void {
    this.compatiblePlans = [];
    this.markUpdated();
  }

  // Dependency Management
  public hasDependencies(): boolean {
    return this.dependencies.length > 0;
  }

  public addDependency(addOnId: string): void {
    if (!this.dependencies.includes(addOnId)) {
      this.dependencies.push(addOnId);
      this.markUpdated();
    }
  }

  public removeDependency(addOnId: string): void {
    const index = this.dependencies.indexOf(addOnId);
    if (index > -1) {
      this.dependencies.splice(index, 1);
      this.markUpdated();
    }
  }

  public checkDependencies(selectedAddOnIds: string[]): { satisfied: boolean; missing: string[] } {
    const missing = this.dependencies.filter(depId => !selectedAddOnIds.includes(depId));
    return {
      satisfied: missing.length === 0,
      missing,
    };
  }

  // Type-specific methods
  public isUsageBased(): boolean {
    return this.type === AddOnType.USAGE;
  }

  public isFeature(): boolean {
    return this.type === AddOnType.FEATURE;
  }

  public isSupport(): boolean {
    return this.type === AddOnType.SUPPORT;
  }

  public isIntegration(): boolean {
    return this.type === AddOnType.INTEGRATION;
  }

  // Bundle Pricing
  public calculateBundlePrice(quantity: number, bundleDiscount: number = 0): number {
    const basePrice = this.getPrice(quantity);
    return basePrice * (1 - bundleDiscount);
  }

  // Comparison
  public comparePrice(other: AddOn): number {
    return this.price - other.price;
  }

  public isMoreExpensiveThan(other: AddOn): boolean {
    return this.price > other.price;
  }

  // Update Methods
  public updatePrice(price: number): void {
    this.price = price;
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

  public setQuantityLimits(included: number, max?: number): void {
    this.includedQuantity = included;
    this.maxQuantity = max;
    this.markUpdated();
  }

  // Utility Methods
  public getTypeLabel(): string {
    const labels: Record<AddOnType, string> = {
      [AddOnType.FEATURE]: 'Feature',
      [AddOnType.USAGE]: 'Usage',
      [AddOnType.SUPPORT]: 'Support',
      [AddOnType.INTEGRATION]: 'Integration',
    };
    return labels[this.type];
  }

  public toJSON(): IAddOn {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      slug: this.slug,
      type: this.type,
      price: this.price,
      billingInterval: this.billingInterval,
      unitLabel: this.unitLabel,
      includedQuantity: this.includedQuantity,
      maxQuantity: this.maxQuantity,
      compatiblePlans: this.compatiblePlans,
      dependencies: this.dependencies,
      isPublic: this.isPublic,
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

// AddOn Bundle Class for package deals
export class AddOnBundle {
  public readonly id: string;
  public name: string;
  public description: string;
  public addOns: { addOn: AddOn; quantity: number }[];
  public discountPercent: number;
  public isActive: boolean;

  constructor(name: string, description: string, discountPercent: number = 0) {
    this.id = crypto.randomUUID();
    this.name = name;
    this.description = description;
    this.addOns = [];
    this.discountPercent = discountPercent;
    this.isActive = true;
  }

  public addAddOn(addOn: AddOn, quantity: number = 1): void {
    this.addOns.push({ addOn, quantity });
  }

  public removeAddOn(addOnId: string): void {
    this.addOns = this.addOns.filter(item => item.addOn.id !== addOnId);
  }

  public getTotalPrice(): number {
    const basePrice = this.addOns.reduce((total, item) => {
      return total + item.addOn.getPrice(item.quantity);
    }, 0);
    
    return basePrice * (1 - this.discountPercent / 100);
  }

  public getSavings(): number {
    const basePrice = this.addOns.reduce((total, item) => {
      return total + item.addOn.getPrice(item.quantity);
    }, 0);
    
    return basePrice * (this.discountPercent / 100);
  }

  public getAllDependencies(): string[] {
    const allDeps = new Set<string>();
    this.addOns.forEach(item => {
      item.addOn.dependencies.forEach(dep => allDeps.add(dep));
    });
    return Array.from(allDeps);
  }

  public validateCompatibility(planId: string): { compatible: boolean; incompatible: string[] } {
    const incompatible = this.addOns
      .filter(item => !item.addOn.isCompatibleWithPlan(planId))
      .map(item => item.addOn.name);
    
    return {
      compatible: incompatible.length === 0,
      incompatible,
    };
  }
}

// AddOn Builder
export class AddOnBuilder {
  private name: string = '';
  private slug: string = '';
  private description: string = '';
  private type: AddOnType = AddOnType.FEATURE;
  private price: number = 0;
  private billingInterval: BillingInterval = BillingInterval.MONTHLY;
  private unitLabel?: string;
  private includedQuantity: number = 0;
  private maxQuantity?: number;
  private compatiblePlans: string[] = [];
  private dependencies: string[] = [];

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

  public setType(type: AddOnType): this {
    this.type = type;
    return this;
  }

  public setPrice(price: number): this {
    this.price = price;
    return this;
  }

  public setBillingInterval(interval: BillingInterval): this {
    this.billingInterval = interval;
    return this;
  }

  public setUnitLabel(label: string): this {
    this.unitLabel = label;
    return this;
  }

  public setQuantityLimits(included: number, max?: number): this {
    this.includedQuantity = included;
    this.maxQuantity = max;
    return this;
  }

  public addCompatiblePlan(planId: string): this {
    this.compatiblePlans.push(planId);
    return this;
  }

  public addDependency(addOnId: string): this {
    this.dependencies.push(addOnId);
    return this;
  }

  public build(): AddOn {
    if (!this.name || !this.slug || this.price < 0) {
      throw new Error('Name, slug, and non-negative price are required');
    }

    return new AddOn({
      name: this.name,
      slug: this.slug,
      description: this.description,
      type: this.type,
      price: this.price,
      billingInterval: this.billingInterval,
      unitLabel: this.unitLabel,
      includedQuantity: this.includedQuantity,
      maxQuantity: this.maxQuantity,
      compatiblePlans: this.compatiblePlans,
      dependencies: this.dependencies,
    });
  }
}
