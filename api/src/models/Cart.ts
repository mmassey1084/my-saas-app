/**
 * Cart Model Class
 * Represents a shopping cart with items, promotions, and checkout logic
 * Implements the Cart pattern with state management
 */

import { ICart, ICartItem, BillingInterval, ISubscriptionPlan, IAddOn } from '../../../shared/types';
import { AddOn } from './AddOn';

export type CartItemType = 'plan' | 'addon';

export interface CartItemDetails {
  item: ISubscriptionPlan | IAddOn;
  type: CartItemType;
  quantity: number;
  billingInterval: BillingInterval;
}

export class Cart implements ICart {
  public readonly id: string;
  public accountId: string;
  public items: ICartItem[];
  public couponCode?: string;
  public promotionIds: string[];
  public readonly createdAt: Date;
  public updatedAt: Date;
  public expiresAt: Date;

  // In-memory cache for item details
  private itemDetails: Map<string, CartItemDetails> = new Map();

  constructor(data: Partial<ICart> & { accountId: string }) {
    this.id = data.id || crypto.randomUUID();
    this.accountId = data.accountId;
    this.items = data.items || [];
    this.couponCode = data.couponCode;
    this.promotionIds = data.promotionIds || [];
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
    this.expiresAt = data.expiresAt || this.calculateExpiry();
  }

  // Static factory method
  public static create(accountId: string): Cart {
    return new Cart({ accountId });
  }

  // ==================== ITEM MANAGEMENT ====================

  public addItem(
    item: ISubscriptionPlan | IAddOn,
    type: CartItemType,
    quantity: number = 1,
    billingInterval?: BillingInterval,
    metadata?: Record<string, unknown>
  ): ICartItem {
    // Validate quantity
    if (quantity <= 0) {
      throw new Error('Quantity must be greater than 0');
    }

    // Check if item already exists
    const existingItemIndex = this.items.findIndex(
      i => i.itemId === item.id && i.type === type
    );

    if (existingItemIndex > -1) {
      // Update existing item
      this.items[existingItemIndex].quantity += quantity;
      this.items[existingItemIndex].billingInterval = 
        billingInterval || this.items[existingItemIndex].billingInterval;
      this.markUpdated();
      return this.items[existingItemIndex];
    }

    // Create new item
    const cartItem: ICartItem = {
      id: crypto.randomUUID(),
      type,
      itemId: item.id,
      quantity,
      billingInterval: billingInterval || (type === 'plan' 
        ? (item as ISubscriptionPlan).billingInterval 
        : (item as IAddOn).billingInterval),
      metadata,
    };

    this.items.push(cartItem);
    this.itemDetails.set(cartItem.id, { item, type, quantity, billingInterval: cartItem.billingInterval });
    this.markUpdated();
    return cartItem;
  }

  public updateItemQuantity(itemId: string, newQuantity: number): boolean {
    if (newQuantity < 0) {
      throw new Error('Quantity cannot be negative');
    }

    const itemIndex = this.items.findIndex(i => i.id === itemId);
    if (itemIndex === -1) return false;

    if (newQuantity === 0) {
      return this.removeItem(itemId);
    }

    this.items[itemIndex].quantity = newQuantity;
    this.markUpdated();
    return true;
  }

  public removeItem(itemId: string): boolean {
    const itemIndex = this.items.findIndex(i => i.id === itemId);
    if (itemIndex === -1) return false;

    const item = this.items[itemIndex];
    this.items.splice(itemIndex, 1);
    this.itemDetails.delete(item.id);
    this.markUpdated();
    return true;
  }

  public removeItemByProductId(productId: string, type: CartItemType): boolean {
    const itemIndex = this.items.findIndex(i => i.itemId === productId && i.type === type);
    if (itemIndex === -1) return false;

    const item = this.items[itemIndex];
    this.items.splice(itemIndex, 1);
    this.itemDetails.delete(item.id);
    this.markUpdated();
    return true;
  }

  public clear(): void {
    this.items = [];
    this.itemDetails.clear();
    this.couponCode = undefined;
    this.promotionIds = [];
    this.markUpdated();
  }

  // ==================== PLAN-SPECIFIC METHODS ====================

  public hasPlan(): boolean {
    return this.items.some(item => item.type === 'plan');
  }

  public getPlanItem(): ICartItem | undefined {
    return this.items.find(item => item.type === 'plan');
  }

  public getPlanId(): string | undefined {
    const planItem = this.getPlanItem();
    return planItem?.itemId;
  }

  public setPlan(plan: ISubscriptionPlan, billingInterval?: BillingInterval): ICartItem {
    // Remove existing plan if any
    const existingPlan = this.getPlanItem();
    if (existingPlan) {
      this.removeItem(existingPlan.id);
    }

    return this.addItem(plan, 'plan', 1, billingInterval);
  }

  public changePlan(newPlan: ISubscriptionPlan, billingInterval?: BillingInterval): ICartItem {
    return this.setPlan(newPlan, billingInterval);
  }

  // ==================== ADD-ON METHODS ====================

  public addAddOn(addOn: IAddOn, quantity: number = 1): ICartItem {
    // Check if add-on is compatible with selected plan
    if (addOn.compatiblePlans.length > 0) {
      const planId = this.getPlanId();
      if (planId && !addOn.compatiblePlans.includes(planId)) {
        throw new Error(`Add-on ${addOn.name} is not compatible with the selected plan`);
      }
    }

    return this.addItem(addOn, 'addon', quantity);
  }

  public getAddOnItems(): ICartItem[] {
    return this.items.filter(item => item.type === 'addon');
  }

  public hasAddOn(addOnId: string): boolean {
    return this.items.some(item => item.type === 'addon' && item.itemId === addOnId);
  }

  public getAddOnQuantity(addOnId: string): number {
    const item = this.items.find(i => i.type === 'addon' && i.itemId === addOnId);
    return item?.quantity || 0;
  }

  // ==================== PROMOTION METHODS ====================

  public applyCoupon(code: string): void {
    this.couponCode = code;
    this.markUpdated();
  }

  public removeCoupon(): void {
    this.couponCode = undefined;
    this.markUpdated();
  }

  public addPromotion(promotionId: string): void {
    if (!this.promotionIds.includes(promotionId)) {
      this.promotionIds.push(promotionId);
      this.markUpdated();
    }
  }

  public removePromotion(promotionId: string): boolean {
    const index = this.promotionIds.indexOf(promotionId);
    if (index > -1) {
      this.promotionIds.splice(index, 1);
      this.markUpdated();
      return true;
    }
    return false;
  }

  public clearPromotions(): void {
    this.promotionIds = [];
    this.couponCode = undefined;
    this.markUpdated();
  }

  // ==================== VALIDATION ====================

  public validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check if cart has items
    if (this.items.length === 0) {
      errors.push('Cart is empty');
    }

    // Check if cart has a plan (required for checkout)
    if (!this.hasPlan()) {
      errors.push('A subscription plan is required');
    }

    // Validate add-on dependencies
    const addOnItems = this.getAddOnItems();
    const selectedAddOnIds = addOnItems.map(item => item.itemId);

    for (const item of addOnItems) {
      const details = this.itemDetails.get(item.id);
      if (details?.item && 'dependencies' in details.item) {
        const addOn = details.item as IAddOn;
        const missingDeps = addOn.dependencies?.filter(
          depId => !selectedAddOnIds.includes(depId)
        );
        if (missingDeps && missingDeps.length > 0) {
          errors.push(`Add-on ${addOn.name} requires: ${missingDeps.join(', ')}`);
        }
      }
    }

    // Check for duplicate plans
    const planItems = this.items.filter(item => item.type === 'plan');
    if (planItems.length > 1) {
      errors.push('Only one plan can be selected');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  // ==================== CALCULATIONS ====================

  public getItemCount(): number {
    return this.items.reduce((total, item) => total + item.quantity, 0);
  }

  public getUniqueItemCount(): number {
    return this.items.length;
  }

  public getSubtotal(calculateItemPrice: (item: ICartItem) => number): number {
    return this.items.reduce((total, item) => {
      return total + calculateItemPrice(item);
    }, 0);
  }

  public getAddOnSubtotal(calculateItemPrice: (item: ICartItem) => number): number {
    return this.getAddOnItems().reduce((total, item) => {
      return total + calculateItemPrice(item);
    }, 0);
  }

  // ==================== STATE CHECKS ====================

  public isExpired(): boolean {
    return new Date() > this.expiresAt;
  }

  public isEmpty(): boolean {
    return this.items.length === 0;
  }

  public canCheckout(): boolean {
    const validation = this.validate();
    return validation.valid && !this.isExpired();
  }

  // ==================== CONVERSION ====================

  public toOrderItems(): Array<{
    type: CartItemType;
    itemId: string;
    quantity: number;
    billingInterval: BillingInterval;
  }> {
    return this.items.map(item => ({
      type: item.type,
      itemId: item.itemId,
      quantity: item.quantity,
      billingInterval: item.billingInterval,
    }));
  }

  // ==================== UTILITY ====================

  private calculateExpiry(): Date {
    const expiry = new Date();
    expiry.setHours(expiry.getHours() + 24); // 24 hour expiry
    return expiry;
  }

  public extendExpiry(hours: number = 24): void {
    this.expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
    this.markUpdated();
  }

  public getSummary(): {
    itemCount: number;
    hasPlan: boolean;
    planId?: string;
    addOnCount: number;
    hasCoupon: boolean;
    couponCode?: string;
    promotionCount: number;
    isValid: boolean;
  } {
    return {
      itemCount: this.getItemCount(),
      hasPlan: this.hasPlan(),
      planId: this.getPlanId(),
      addOnCount: this.getAddOnItems().length,
      hasCoupon: !!this.couponCode,
      couponCode: this.couponCode,
      promotionCount: this.promotionIds.length,
      isValid: this.validate().valid,
    };
  }

  public toJSON(): ICart {
    return {
      id: this.id,
      accountId: this.accountId,
      items: this.items,
      couponCode: this.couponCode,
      promotionIds: this.promotionIds,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      expiresAt: this.expiresAt,
    };
  }

  private markUpdated(): void {
    this.updatedAt = new Date();
    this.expiresAt = this.calculateExpiry();
  }
}

// Cart Builder for complex cart creation
export class CartBuilder {
  private cart: Cart;

  constructor(accountId: string) {
    this.cart = Cart.create(accountId);
  }

  public withPlan(plan: ISubscriptionPlan, billingInterval?: BillingInterval): this {
    this.cart.setPlan(plan, billingInterval);
    return this;
  }

  public withAddOn(addOn: IAddOn, quantity: number = 1): this {
    this.cart.addAddOn(addOn, quantity);
    return this;
  }

  public withCoupon(code: string): this {
    this.cart.applyCoupon(code);
    return this;
  }

  public withPromotion(promotionId: string): this {
    this.cart.addPromotion(promotionId);
    return this;
  }

  public build(): Cart {
    return this.cart;
  }
}
