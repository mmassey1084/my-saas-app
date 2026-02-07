/**
 * Invoice Model Class
 * Represents a billing invoice with line items and payment tracking
 * Follows Single Responsibility Principle for invoice management
 */

import { IInvoice, IInvoiceLineItem, IOrder } from '../../../shared/types';

export type InvoiceStatus = 'draft' | 'open' | 'paid' | 'uncollectible' | 'void';

export interface InvoiceCreationData {
  accountId: string;
  orderId: string;
  invoiceNumber: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  currency: string;
  dueDate: Date;
  lineItems: IInvoiceLineItem[];
}

export class Invoice implements IInvoice {
  public readonly id: string;
  public accountId: string;
  public orderId: string;
  public stripeInvoiceId?: string;
  public invoiceNumber: string;
  public status: InvoiceStatus;
  public subtotal: number;
  public discountAmount: number;
  public taxAmount: number;
  public total: number;
  public currency: string;
  public dueDate: Date;
  public paidAt?: Date;
  public pdfUrl?: string;
  public lineItems: IInvoiceLineItem[];
  public metadata?: Record<string, unknown>;
  public readonly createdAt: Date;
  public updatedAt: Date;

  constructor(data: Partial<IInvoice> & InvoiceCreationData) {
    this.id = data.id || crypto.randomUUID();
    this.accountId = data.accountId;
    this.orderId = data.orderId;
    this.stripeInvoiceId = data.stripeInvoiceId;
    this.invoiceNumber = data.invoiceNumber;
    this.status = data.status || 'draft';
    this.subtotal = data.subtotal;
    this.discountAmount = data.discountAmount;
    this.taxAmount = data.taxAmount;
    this.total = data.total;
    this.currency = data.currency;
    this.dueDate = data.dueDate;
    this.paidAt = data.paidAt;
    this.pdfUrl = data.pdfUrl;
    this.lineItems = data.lineItems;
    this.metadata = data.metadata;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  // Static factory method
  public static create(data: InvoiceCreationData): Invoice {
    return new Invoice(data);
  }

  // Generate invoice number: INV-YYYYMMDD-XXXX
  public static generateInvoiceNumber(): string {
    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.floor(1000 + Math.random() * 9000);
    return `INV-${dateStr}-${random}`;
  }

  // Create invoice from order
  public static fromOrder(order: IOrder, dueDays: number = 30): Invoice {
    const lineItems: IInvoiceLineItem[] = order.items.map(item => ({
      description: `${item.name} (${item.billingInterval})`,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      amount: item.totalPrice,
    }));

    // Add discount line item if applicable
    if (order.discountAmount > 0) {
      lineItems.push({
        description: 'Discounts',
        quantity: 1,
        unitPrice: -order.discountAmount,
        amount: -order.discountAmount,
      });
    }

    // Add tax line item if applicable
    if (order.taxAmount > 0) {
      lineItems.push({
        description: 'Tax',
        quantity: 1,
        unitPrice: order.taxAmount,
        amount: order.taxAmount,
      });
    }

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + dueDays);

    return new Invoice({
      accountId: order.accountId,
      orderId: order.id,
      invoiceNumber: Invoice.generateInvoiceNumber(),
      subtotal: order.subtotal,
      discountAmount: order.discountAmount,
      taxAmount: order.taxAmount,
      total: order.total,
      currency: order.currency,
      dueDate,
      lineItems,
    });
  }

  // ==================== STATUS MANAGEMENT ====================

  public canTransitionTo(newStatus: InvoiceStatus): boolean {
    const validTransitions: Record<InvoiceStatus, InvoiceStatus[]> = {
      draft: ['open', 'void'],
      open: ['paid', 'uncollectible', 'void'],
      paid: ['void'],
      uncollectible: ['open', 'void'],
      void: [],
    };

    return validTransitions[this.status]?.includes(newStatus) || false;
  }

  public transitionTo(newStatus: InvoiceStatus): boolean {
    if (!this.canTransitionTo(newStatus)) {
      throw new Error(`Cannot transition from ${this.status} to ${newStatus}`);
    }

    this.status = newStatus;
    this.markUpdated();
    return true;
  }

  public finalize(): void {
    if (this.status !== 'draft') {
      throw new Error('Only draft invoices can be finalized');
    }
    this.transitionTo('open');
  }

  public markAsPaid(): void {
    if (this.status !== 'open') {
      throw new Error('Only open invoices can be marked as paid');
    }
    this.paidAt = new Date();
    this.transitionTo('paid');
  }

  public markAsUncollectible(): void {
    this.transitionTo('uncollectible');
  }

  public void(): void {
    this.transitionTo('void');
  }

  // ==================== PAYMENT TRACKING ====================

  public isPaid(): boolean {
    return this.status === 'paid';
  }

  public isOverdue(): boolean {
    if (this.isPaid() || this.status === 'void') {
      return false;
    }
    return new Date() > this.dueDate;
  }

  public getDaysOverdue(): number {
    if (!this.isOverdue()) return 0;
    const diffTime = new Date().getTime() - this.dueDate.getTime();
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }

  public getDaysUntilDue(): number {
    if (this.isPaid() || this.status === 'void') return 0;
    const diffTime = this.dueDate.getTime() - new Date().getTime();
    return Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));
  }

  // ==================== FINANCIAL CALCULATIONS ====================

  public getAmountDue(): number {
    if (this.isPaid()) return 0;
    if (this.status === 'void') return 0;
    return this.total;
  }

  public getDiscountPercentage(): number {
    if (this.subtotal === 0) return 0;
    return Math.round((this.discountAmount / this.subtotal) * 100 * 100) / 100;
  }

  public getTaxRate(): number {
    const taxableAmount = this.subtotal - this.discountAmount;
    if (taxableAmount === 0) return 0;
    return Math.round((this.taxAmount / taxableAmount) * 100 * 100) / 100;
  }

  // ==================== LINE ITEM MANAGEMENT ====================

  public addLineItem(item: IInvoiceLineItem): void {
    if (this.status !== 'draft') {
      throw new Error('Can only add line items to draft invoices');
    }
    this.lineItems.push(item);
    this.recalculateTotals();
    this.markUpdated();
  }

  public removeLineItem(index: number): boolean {
    if (this.status !== 'draft') {
      throw new Error('Can only remove line items from draft invoices');
    }
    if (index < 0 || index >= this.lineItems.length) return false;
    this.lineItems.splice(index, 1);
    this.recalculateTotals();
    this.markUpdated();
    return true;
  }

  private recalculateTotals(): void {
    this.subtotal = this.lineItems
      .filter(item => item.amount > 0)
      .reduce((sum, item) => sum + item.amount, 0);
    
    this.discountAmount = Math.abs(this.lineItems
      .filter(item => item.description.toLowerCase().includes('discount'))
      .reduce((sum, item) => sum + item.amount, 0));
    
    this.total = this.subtotal - this.discountAmount + this.taxAmount;
  }

  // ==================== STRIPE INTEGRATION ====================

  public setStripeInvoiceId(stripeInvoiceId: string): void {
    this.stripeInvoiceId = stripeInvoiceId;
    this.markUpdated();
  }

  // ==================== PDF GENERATION ====================

  public setPdfUrl(url: string): void {
    this.pdfUrl = url;
    this.markUpdated();
  }

  public hasPdf(): boolean {
    return !!this.pdfUrl;
  }

  // ==================== VALIDATION ====================

  public validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!this.invoiceNumber) {
      errors.push('Invoice number is required');
    }

    if (this.lineItems.length === 0) {
      errors.push('Invoice must have at least one line item');
    }

    if (this.subtotal < 0) {
      errors.push('Subtotal cannot be negative');
    }

    if (this.total < 0) {
      errors.push('Total cannot be negative');
    }

    const calculatedTotal = this.lineItems.reduce((sum, item) => sum + item.amount, 0);
    if (Math.abs(calculatedTotal - this.total) > 0.01) {
      errors.push('Total does not match sum of line items');
    }

    if (this.dueDate <= this.createdAt) {
      errors.push('Due date must be after creation date');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  // ==================== ANALYTICS ====================

  public getAgeInDays(): number {
    const diffTime = new Date().getTime() - this.createdAt.getTime();
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }

  public getPaymentTimeInDays(): number | undefined {
    if (!this.paidAt) return undefined;
    const diffTime = this.paidAt.getTime() - this.createdAt.getTime();
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }

  // ==================== SERIALIZATION ====================

  public toJSON(): IInvoice {
    return {
      id: this.id,
      accountId: this.accountId,
      orderId: this.orderId,
      stripeInvoiceId: this.stripeInvoiceId,
      invoiceNumber: this.invoiceNumber,
      status: this.status,
      subtotal: this.subtotal,
      discountAmount: this.discountAmount,
      taxAmount: this.taxAmount,
      total: this.total,
      currency: this.currency,
      dueDate: this.dueDate,
      paidAt: this.paidAt,
      pdfUrl: this.pdfUrl,
      lineItems: this.lineItems,
      metadata: this.metadata,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  public toSummary(): {
    invoiceNumber: string;
    status: InvoiceStatus;
    total: number;
    currency: string;
    dueDate: Date;
    isPaid: boolean;
    isOverdue: boolean;
  } {
    return {
      invoiceNumber: this.invoiceNumber,
      status: this.status,
      total: this.total,
      currency: this.currency,
      dueDate: this.dueDate,
      isPaid: this.isPaid(),
      isOverdue: this.isOverdue(),
    };
  }

  // ==================== UTILITY ====================

  public formatAmount(): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: this.currency,
    }).format(this.total);
  }

  private markUpdated(): void {
    this.updatedAt = new Date();
  }
}

// Invoice Builder
export class InvoiceBuilder {
  private accountId: string = '';
  private orderId: string = '';
  private invoiceNumber: string = '';
  private lineItems: IInvoiceLineItem[] = [];
  private subtotal: number = 0;
  private discountAmount: number = 0;
  private taxAmount: number = 0;
  private total: number = 0;
  private currency: string = 'USD';
  private dueDate?: Date;

  public setAccount(accountId: string): this {
    this.accountId = accountId;
    return this;
  }

  public setOrder(orderId: string): this {
    this.orderId = orderId;
    return this;
  }

  public setInvoiceNumber(number: string): this {
    this.invoiceNumber = number;
    return this;
  }

  public addLineItem(description: string, quantity: number, unitPrice: number): this {
    this.lineItems.push({
      description,
      quantity,
      unitPrice,
      amount: quantity * unitPrice,
    });
    this.recalculateTotals();
    return this;
  }

  public setDiscount(amount: number): this {
    this.discountAmount = amount;
    this.recalculateTotals();
    return this;
  }

  public setTax(amount: number): this {
    this.taxAmount = amount;
    this.recalculateTotals();
    return this;
  }

  public setCurrency(currency: string): this {
    this.currency = currency;
    return this;
  }

  public setDueDate(date: Date): this {
    this.dueDate = date;
    return this;
  }

  public setDueDays(days: number): this {
    const date = new Date();
    date.setDate(date.getDate() + days);
    this.dueDate = date;
    return this;
  }

  private recalculateTotals(): void {
    this.subtotal = this.lineItems.reduce((sum, item) => sum + item.amount, 0);
    this.total = this.subtotal - this.discountAmount + this.taxAmount;
  }

  public build(): Invoice {
    if (!this.accountId || !this.orderId) {
      throw new Error('Account ID and Order ID are required');
    }

    return Invoice.create({
      accountId: this.accountId,
      orderId: this.orderId,
      invoiceNumber: this.invoiceNumber || Invoice.generateInvoiceNumber(),
      subtotal: this.subtotal,
      discountAmount: this.discountAmount,
      taxAmount: this.taxAmount,
      total: this.total,
      currency: this.currency,
      dueDate: this.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      lineItems: this.lineItems,
    });
  }
}
