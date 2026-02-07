/**
 * Account Model Class
 * Represents a customer account with billing information
 * Links to User (1:1 relationship) and manages payment/subscription data
 */

import { IAccount, IAddress, IPaymentMethod, ISubscription } from '../../../shared/types';

export class Account implements IAccount {
  public readonly id: string;
  public userId: string;
  public companyName?: string;
  public billingAddress?: IAddress;
  public paymentMethods: IPaymentMethod[];
  public defaultPaymentMethodId?: string;
  public taxExempt: boolean;
  public taxId?: string;
  public currency: string;
  public timezone: string;
  public stripeCustomerId?: string;
  public readonly createdAt: Date;
  public updatedAt: Date;

  // Internal tracking
  private subscriptions: ISubscription[] = [];

  constructor(data: Partial<IAccount> & { userId: string }) {
    this.id = data.id || crypto.randomUUID();
    this.userId = data.userId;
    this.companyName = data.companyName;
    this.billingAddress = data.billingAddress;
    this.paymentMethods = data.paymentMethods || [];
    this.defaultPaymentMethodId = data.defaultPaymentMethodId;
    this.taxExempt = data.taxExempt || false;
    this.taxId = data.taxId;
    this.currency = data.currency || 'USD';
    this.timezone = data.timezone || 'UTC';
    this.stripeCustomerId = data.stripeCustomerId;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  // Static factory method
  public static create(userId: string, companyName?: string): Account {
    return new Account({
      userId,
      companyName,
      paymentMethods: [],
      currency: 'USD',
      timezone: 'UTC',
    });
  }

  // Billing Address Management
  public setBillingAddress(address: IAddress): void {
    this.validateAddress(address);
    this.billingAddress = address;
    this.markUpdated();
  }

  public getBillingCountry(): string | undefined {
    return this.billingAddress?.country;
  }

  public getBillingRegion(): string | undefined {
    return this.billingAddress?.state;
  }

  // Payment Method Management
  public addPaymentMethod(paymentMethod: Omit<IPaymentMethod, 'id'>): IPaymentMethod {
    const newMethod: IPaymentMethod = {
      ...paymentMethod,
      id: crypto.randomUUID(),
    };

    // First payment method becomes default
    if (this.paymentMethods.length === 0) {
      newMethod.isDefault = true;
      this.defaultPaymentMethodId = newMethod.id;
    }

    this.paymentMethods.push(newMethod);
    this.markUpdated();
    return newMethod;
  }

  public removePaymentMethod(paymentMethodId: string): boolean {
    const index = this.paymentMethods.findIndex(pm => pm.id === paymentMethodId);
    if (index === -1) return false;

    const wasDefault = this.paymentMethods[index].isDefault;
    this.paymentMethods.splice(index, 1);

    // If we removed the default, set a new default
    if (wasDefault && this.paymentMethods.length > 0) {
      this.paymentMethods[0].isDefault = true;
      this.defaultPaymentMethodId = this.paymentMethods[0].id;
    } else if (this.paymentMethods.length === 0) {
      this.defaultPaymentMethodId = undefined;
    }

    this.markUpdated();
    return true;
  }

  public setDefaultPaymentMethod(paymentMethodId: string): boolean {
    const method = this.paymentMethods.find(pm => pm.id === paymentMethodId);
    if (!method) return false;

    // Unset current default
    this.paymentMethods.forEach(pm => pm.isDefault = false);

    // Set new default
    method.isDefault = true;
    this.defaultPaymentMethodId = paymentMethodId;
    this.markUpdated();
    return true;
  }

  public getDefaultPaymentMethod(): IPaymentMethod | undefined {
    return this.paymentMethods.find(pm => pm.id === this.defaultPaymentMethodId);
  }

  public hasValidPaymentMethod(): boolean {
    return this.paymentMethods.some(pm => {
      if (pm.type === 'card' && pm.expMonth && pm.expYear) {
        const now = new Date();
        const expDate = new Date(pm.expYear, pm.expMonth - 1);
        return expDate > now;
      }
      return true;
    });
  }

  // Tax Management
  public setTaxExempt(exempt: boolean, taxId?: string): void {
    this.taxExempt = exempt;
    if (exempt && taxId) {
      this.taxId = taxId;
    } else if (!exempt) {
      this.taxId = undefined;
    }
    this.markUpdated();
  }

  public getTaxInformation(): { exempt: boolean; country?: string; region?: string; taxId?: string } {
    return {
      exempt: this.taxExempt,
      country: this.billingAddress?.country,
      region: this.billingAddress?.state,
      taxId: this.taxId,
    };
  }

  // Currency & Timezone
  public setCurrency(currency: string): void {
    this.currency = currency.toUpperCase();
    this.markUpdated();
  }

  public setTimezone(timezone: string): void {
    this.timezone = timezone;
    this.markUpdated();
  }

  // Stripe Integration
  public setStripeCustomerId(customerId: string): void {
    this.stripeCustomerId = customerId;
    this.markUpdated();
  }

  // Company Information
  public updateCompanyInfo(companyName: string): void {
    this.companyName = companyName;
    this.markUpdated();
  }

  // Subscription Management (in-memory tracking)
  public addSubscription(subscription: ISubscription): void {
    this.subscriptions.push(subscription);
  }

  public getActiveSubscriptions(): ISubscription[] {
    return this.subscriptions.filter(sub => 
      ['active', 'trialing'].includes(sub.status)
    );
  }

  public hasActiveSubscription(): boolean {
    return this.getActiveSubscriptions().length > 0;
  }

  // Validation
  private validateAddress(address: IAddress): void {
    if (!address.line1) throw new Error('Address line 1 is required');
    if (!address.city) throw new Error('City is required');
    if (!address.country) throw new Error('Country is required');
  }

  // Utility Methods
  public getDisplayName(): string {
    return this.companyName || `Account ${this.id.slice(0, 8)}`;
  }

  public isNewCustomer(): boolean {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return this.createdAt > thirtyDaysAgo;
  }

  public toJSON(): IAccount {
    return {
      id: this.id,
      userId: this.userId,
      companyName: this.companyName,
      billingAddress: this.billingAddress,
      paymentMethods: this.paymentMethods,
      defaultPaymentMethodId: this.defaultPaymentMethodId,
      taxExempt: this.taxExempt,
      taxId: this.taxId,
      currency: this.currency,
      timezone: this.timezone,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      stripeCustomerId: this.stripeCustomerId
    };
  }

  private markUpdated(): void {
    this.updatedAt = new Date();
  }
}

// Account Settings Builder
export class AccountSettingsBuilder {
  private account: Account;

  constructor(account: Account) {
    this.account = account;
  }

  public withBillingAddress(address: IAddress): this {
    this.account.setBillingAddress(address);
    return this;
  }

  public withCompanyName(name: string): this {
    this.account.updateCompanyInfo(name);
    return this;
  }

  public withTaxExemption(exempt: boolean, taxId?: string): this {
    this.account.setTaxExempt(exempt, taxId);
    return this;
  }

  public withCurrency(currency: string): this {
    this.account.setCurrency(currency);
    return this;
  }

  public withTimezone(timezone: string): this {
    this.account.setTimezone(timezone);
    return this;
  }

  public build(): Account {
    return this.account;
  }
}
