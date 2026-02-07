/**
 * Order Model Class
 * Represents a completed order with payment and fulfillment tracking
 * Implements State Pattern for order status transitions
 */

import { 
  IOrder, 
  IOrderItem, 
  IAppliedPromotion,
  PaymentStatus,
  BillingInterval,
  CartItemType,
} from '../../../shared/types';


export type OrderStatus = PaymentStatus;

export interface OrderCreationData {
  accountId: string;
  cartId: string;
  items: IOrderItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  currency: string;
  couponCode?: string;
  appliedPromotions: IAppliedPromotion[];
}

export class Order implements IOrder {
  public readonly id: string;
  public accountId: string;
  public cartId: string;
  public status: PaymentStatus;
  public items: IOrderItem[];
  public subtotal: number;
  public discountAmount: number;
  public taxAmount: number;
  public total: number;
  public currency: string;
  public couponCode?: string;
  public appliedPromotions: IAppliedPromotion[];
  public paymentIntentId?: string;
  public invoiceId?: string;
  public readonly createdAt: Date;
  public updatedAt: Date;

  // Status transition history
  private statusHistory: Array<{ status: PaymentStatus; timestamp: Date; note?: string }> = [];

  constructor(data: Partial<IOrder> & OrderCreationData) {
    this.id = data.id || crypto.randomUUID();
    this.accountId = data.accountId;
    this.cartId = data.cartId;
    this.status = data.status || PaymentStatus.PENDING;
    this.items = data.items;
    this.subtotal = data.subtotal;
    this.discountAmount = data.discountAmount;
    this.taxAmount = data.taxAmount;
    this.total = data.total;
    this.currency = data.currency;
    this.couponCode = data.couponCode;
    this.appliedPromotions = data.appliedPromotions || [];
    this.paymentIntentId = data.paymentIntentId;
    this.invoiceId = data.invoiceId;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();

    // Initialize status history
    this.statusHistory.push({
      status: this.status,
      timestamp: this.createdAt,
      note: 'Order created',
    });
  }

  // Static factory method
  public static create(data: OrderCreationData): Order {
    return new Order(data);
  }

  // ==================== STATUS MANAGEMENT ====================

  public canTransitionTo(newStatus: PaymentStatus): boolean {
    const validTransitions: Record<PaymentStatus, PaymentStatus[]> = {
      [PaymentStatus.PENDING]: [PaymentStatus.COMPLETED, PaymentStatus.FAILED],
      [PaymentStatus.COMPLETED]: [PaymentStatus.REFUNDED, PaymentStatus.PARTIALLY_REFUNDED],
      [PaymentStatus.FAILED]: [PaymentStatus.PENDING],
      [PaymentStatus.REFUNDED]: [],
      [PaymentStatus.PARTIALLY_REFUNDED]: [PaymentStatus.REFUNDED],
    };

    return validTransitions[this.status]?.includes(newStatus) || false;
  }

  public transitionTo(newStatus: PaymentStatus, note?: string): boolean {
    if (!this.canTransitionTo(newStatus)) {
      throw new Error(`Cannot transition from ${this.status} to ${newStatus}`);
    }

    this.status = newStatus;
    this.statusHistory.push({
      status: newStatus,
      timestamp: new Date(),
      note,
    });
    this.markUpdated();
    return true;
  }

  public markAsCompleted(paymentIntentId?: string): void {
    if (paymentIntentId) {
      this.paymentIntentId = paymentIntentId;
    }
    this.transitionTo(PaymentStatus.COMPLETED, 'Payment completed successfully');
  }

  public markAsFailed(reason?: string): void {
    this.transitionTo(PaymentStatus.FAILED, reason || 'Payment failed');
  }

  public markAsRefunded(amount?: number): void {
    if (amount && amount < this.total) {
      this.transitionTo(PaymentStatus.PARTIALLY_REFUNDED, `Partial refund: ${amount}`);
    } else {
      this.transitionTo(PaymentStatus.REFUNDED, 'Full refund processed');
    }
  }

  // ==================== ITEM MANAGEMENT ====================

  public getPlanItem(): IOrderItem | undefined {
    return this.items.find(item => item.type === 'plan');
  }

  public getAddOnItems(): IOrderItem[] {
    return this.items.filter(item => item.type === 'addon');
  }

  public getItemById(itemId: string): IOrderItem | undefined {
    return this.items.find(item => item.id === itemId);
  }

  public getTotalQuantity(): number {
    return this.items.reduce((total, item) => total + item.quantity, 0);
  }

  // ==================== FINANCIAL CALCULATIONS ====================

  public getDiscountPercentage(): number {
    if (this.subtotal === 0) return 0;
    return Math.round((this.discountAmount / this.subtotal) * 100 * 100) / 100;
  }

  public getTaxRate(): number {
    const taxableAmount = this.subtotal - this.discountAmount;
    if (taxableAmount === 0) return 0;
    return Math.round((this.taxAmount / taxableAmount) * 100 * 100) / 100;
  }

  public getSavingsAmount(): number {
    return this.discountAmount;
  }

  public getFinalAmount(): number {
    return this.total;
  }

  public isFullyPaid(): boolean {
    return this.status === PaymentStatus.COMPLETED;
  }

  public canBeRefunded(): boolean {
    return this.status === PaymentStatus.COMPLETED || this.status === PaymentStatus.PARTIALLY_REFUNDED;
  }

  // ==================== PROMOTION TRACKING ====================

  public getAppliedPromotionIds(): string[] {
    return this.appliedPromotions.map(p => p.promotionId);
  }

  public getTotalDiscountFromPromotions(): number {
    return this.appliedPromotions.reduce((total, promo) => total + promo.discountAmount, 0);
  }

  public hasPromotion(promotionId: string): boolean {
    return this.appliedPromotions.some(p => p.promotionId === promotionId);
  }

  // ==================== INVOICE INTEGRATION ====================

  public setInvoiceId(invoiceId: string): void {
    this.invoiceId = invoiceId;
    this.markUpdated();
  }

  public hasInvoice(): boolean {
    return !!this.invoiceId;
  }

  // ==================== VALIDATION ====================

  public validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (this.items.length === 0) {
      errors.push('Order must have at least one item');
    }

    if (this.subtotal < 0) {
      errors.push('Subtotal cannot be negative');
    }

    if (this.discountAmount < 0) {
      errors.push('Discount amount cannot be negative');
    }

    if (this.discountAmount > this.subtotal) {
      errors.push('Discount amount cannot exceed subtotal');
    }

    if (this.taxAmount < 0) {
      errors.push('Tax amount cannot be negative');
    }

    const calculatedTotal = this.subtotal - this.discountAmount + this.taxAmount;
    if (Math.abs(calculatedTotal - this.total) > 0.01) {
      errors.push('Total amount does not match subtotal - discount + tax');
    }

    // Validate items
    const planItems = this.items.filter(item => item.type === 'plan');
    if (planItems.length > 1) {
      errors.push('Order can only contain one plan');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  // ==================== ANALYTICS ====================

  public getOrderValue(): number {
    return this.total;
  }

  public getDaysSinceOrder(): number {
    const now = new Date();
    const diffTime = now.getTime() - this.createdAt.getTime();
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }

  public isRecent(days: number = 7): boolean {
    return this.getDaysSinceOrder() <= days;
  }

  // ==================== SERIALIZATION ====================

  public toJSON(): IOrder {
    return {
      id: this.id,
      accountId: this.accountId,
      cartId: this.cartId,
      status: this.status,
      items: this.items,
      subtotal: this.subtotal,
      discountAmount: this.discountAmount,
      taxAmount: this.taxAmount,
      total: this.total,
      currency: this.currency,
      couponCode: this.couponCode,
      appliedPromotions: this.appliedPromotions,
      paymentIntentId: this.paymentIntentId,
      invoiceId: this.invoiceId,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  public getStatusHistory(): Array<{ status: PaymentStatus; timestamp: Date; note?: string }> {
    return [...this.statusHistory];
  }

  // ==================== UTILITY ====================

  public getSummary(): {
    orderId: string;
    status: PaymentStatus;
    itemCount: number;
    total: number;
    currency: string;
    hasPlan: boolean;
    hasAddOns: boolean;
    isPaid: boolean;
    createdAt: Date;
  } {
    return {
      orderId: this.id,
      status: this.status,
      itemCount: this.items.length,
      total: this.total,
      currency: this.currency,
      hasPlan: !!this.getPlanItem(),
      hasAddOns: this.getAddOnItems().length > 0,
      isPaid: this.isFullyPaid(),
      createdAt: this.createdAt,
    };
  }

  private markUpdated(): void {
    this.updatedAt = new Date();
  }
}

// Order Item Builder
export class OrderItemBuilder {
  private item: Partial<IOrderItem> = {};

  public setType(type: CartItemType): this {
    this.item.type = type;
    return this;
  }

  public setProduct(itemId: string, name: string, description: string): this {
    this.item.itemId = itemId;
    this.item.name = name;
    this.item.description = description;
    return this;
  }

  public setQuantity(quantity: number): this {
    this.item.quantity = quantity;
    return this;
  }

  public setPricing(unitPrice: number): this {
    this.item.unitPrice = unitPrice;
    this.item.totalPrice = unitPrice * (this.item.quantity || 1);
    return this;
  }

  public setBillingInterval(interval: BillingInterval): this {
    this.item.billingInterval = interval;
    return this;
  }

  public build(): IOrderItem {
    if (!this.item.itemId || !this.item.name || this.item.unitPrice === undefined) {
      throw new Error('Item ID, name, and unit price are required');
    }

    return {
      id: crypto.randomUUID(),
      type: this.item.type!,
      itemId: this.item.itemId,
      name: this.item.name,
      description: this.item.description || '',
      quantity: this.item.quantity || 1,
      unitPrice: this.item.unitPrice,
      totalPrice: this.item.totalPrice || this.item.unitPrice * (this.item.quantity || 1),
      billingInterval: this.item.billingInterval || BillingInterval.MONTHLY,
    };
  }
}

// Order Builder
export class OrderBuilder {
  private accountId: string = '';
  private cartId: string = '';
  private items: IOrderItem[] = [];
  private subtotal: number = 0;
  private discountAmount: number = 0;
  private taxAmount: number = 0;
  private total: number = 0;
  private currency: string = 'USD';
  private couponCode?: string;
  private appliedPromotions: IAppliedPromotion[] = [];

  public setAccount(accountId: string): this {
    this.accountId = accountId;
    return this;
  }

  public setCart(cartId: string): this {
    this.cartId = cartId;
    return this;
  }

  public addItem(item: IOrderItem): this {
    this.items.push(item);
    this.recalculateTotals();
    return this;
  }

  public setPricing(subtotal: number, discount: number = 0, tax: number = 0): this {
    this.subtotal = subtotal;
    this.discountAmount = discount;
    this.taxAmount = tax;
    this.total = subtotal - discount + tax;
    return this;
  }

  public setCurrency(currency: string): this {
    this.currency = currency;
    return this;
  }

  public setCoupon(code: string): this {
    this.couponCode = code;
    return this;
  }

  public addPromotion(promotion: IAppliedPromotion): this {
    this.appliedPromotions.push(promotion);
    return this;
  }

  private recalculateTotals(): void {
    this.subtotal = this.items.reduce((sum, item) => sum + item.totalPrice, 0);
    this.total = this.subtotal - this.discountAmount + this.taxAmount;
  }

  public build(): Order {
    if (!this.accountId || !this.cartId) {
      throw new Error('Account ID and Cart ID are required');
    }

    return Order.create({
      accountId: this.accountId,
      cartId: this.cartId,
      items: this.items,
      subtotal: this.subtotal,
      discountAmount: this.discountAmount,
      taxAmount: this.taxAmount,
      total: this.total,
      currency: this.currency,
      couponCode: this.couponCode,
      appliedPromotions: this.appliedPromotions,
    });
  }
}
