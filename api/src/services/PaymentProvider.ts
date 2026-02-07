/**
 * PaymentProvider - Stripe Integration
 * Implements the Strategy Pattern for payment processing
 * Provides secure payment handling with webhook verification
 */

import Stripe from "stripe";
import {
  IPaymentProvider,
  IPaymentIntent,
  IPaymentResult,
  ISubscriptionItem,
  ISubscriptionResult,
  IWebhookEvent,
} from "../types";
import { IAccount } from "../../../shared/types";

// Custom error classes for payment failures
export class PaymentError extends Error {
  constructor(
    message: string,
    public code: string,
    public stripeCode?: string
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

export class WebhookError extends Error {
  constructor(message: string, public signature?: string) {
    super(message);
    this.name = "WebhookError";
  }
}

export interface StripeConfig {
  secretKey: string;
  webhookSecret: string;
  apiVersion?: string;
}

export class StripePaymentProvider implements IPaymentProvider {
  public readonly name = "stripe";
  private stripe: Stripe;
  private webhookSecret: string;

  constructor(config: StripeConfig) {
    this.stripe = new Stripe(config.secretKey, {
      apiVersion:
        (config.apiVersion as Stripe.LatestApiVersion) || "2024-12-18.acacia",
    });
    this.webhookSecret = config.webhookSecret;
  }

  // ==================== CUSTOMER MANAGEMENT ====================

  public async createCustomer(account: IAccount): Promise<string> {
    try {
      const customer = await this.stripe.customers.create({
        email: this.getAccountEmail(account),
        name: account.companyName || undefined,
        metadata: {
          accountId: account.id,
          userId: account.userId,
        },
        address: account.billingAddress
          ? {
              line1: account.billingAddress.line1,
              line2: account.billingAddress.line2,
              city: account.billingAddress.city,
              state: account.billingAddress.state,
              postal_code: account.billingAddress.postalCode,
              country: account.billingAddress.country,
            }
          : undefined,
      });

      return customer.id;
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async updateCustomer(
    stripeCustomerId: string,
    updates: Partial<IAccount>
  ): Promise<void> {
    try {
      await this.stripe.customers.update(stripeCustomerId, {
        name: updates.companyName || undefined,
        address: updates.billingAddress
          ? {
              line1: updates.billingAddress.line1,
              line2: updates.billingAddress.line2,
              city: updates.billingAddress.city,
              state: updates.billingAddress.state,
              postal_code: updates.billingAddress.postalCode,
              country: updates.billingAddress.country,
            }
          : undefined,
      });
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async deleteCustomer(stripeCustomerId: string): Promise<void> {
    try {
      await this.stripe.customers.del(stripeCustomerId);
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  // ==================== PAYMENT METHODS ====================

  public async attachPaymentMethod(
    stripeCustomerId: string,
    paymentMethodId: string
  ): Promise<void> {
    try {
      await this.stripe.paymentMethods.attach(paymentMethodId, {
        customer: stripeCustomerId,
      });
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async detachPaymentMethod(paymentMethodId: string): Promise<void> {
    try {
      await this.stripe.paymentMethods.detach(paymentMethodId);
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async setDefaultPaymentMethod(
    stripeCustomerId: string,
    paymentMethodId: string
  ): Promise<void> {
    try {
      await this.stripe.customers.update(stripeCustomerId, {
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
      });
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  // ==================== PAYMENT INTENTS ====================

  public async createPaymentIntent(
    amount: number,
    currency: string,
    customerId: string,
    metadata?: Record<string, unknown>
  ): Promise<IPaymentIntent> {
    try {
      // Convert amount to cents for Stripe
      const amountInCents = Math.round(amount * 100);

      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: amountInCents,
        currency: currency.toLowerCase(),
        customer: customerId,
        metadata: metadata as Record<string, string>,
        automatic_payment_methods: {
          enabled: true,
        },
      });

      return {
        id: paymentIntent.id,
        clientSecret: paymentIntent.client_secret!,
        amount: amount,
        currency: currency,
        status: paymentIntent.status,
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async retrievePaymentIntent(
    paymentIntentId: string
  ): Promise<IPaymentIntent> {
    try {
      const paymentIntent = await this.stripe.paymentIntents.retrieve(
        paymentIntentId
      );

      return {
        id: paymentIntent.id,
        clientSecret: paymentIntent.client_secret!,
        amount: paymentIntent.amount / 100,
        currency: paymentIntent.currency.toUpperCase(),
        status: paymentIntent.status,
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async confirmPayment(paymentIntentId: string): Promise<IPaymentResult> {
    try {
      const paymentIntent = await this.stripe.paymentIntents.confirm(
        paymentIntentId
      );

      return {
        success: paymentIntent.status === "succeeded",
        paymentIntentId: paymentIntent.id,
        status: paymentIntent.status,
      };
    } catch (error) {
      const stripeError = this.handleStripeError(error);
      return {
        success: false,
        paymentIntentId: paymentIntentId,
        status: "failed",
        error: stripeError.message,
      };
    }
  }

  public async cancelPayment(paymentIntentId: string): Promise<void> {
    try {
      await this.stripe.paymentIntents.cancel(paymentIntentId);
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  // ==================== SUBSCRIPTIONS ====================

  public async createSubscription(
    customerId: string,
    items: ISubscriptionItem[],
    trialDays?: number,
    metadata?: Record<string, unknown>
  ): Promise<ISubscriptionResult> {
    try {
      const subscriptionData: Stripe.SubscriptionCreateParams = {
        customer: customerId,
        items: items.map((item) => ({
          price: item.priceId,
          quantity: item.quantity,
        })),
        metadata: metadata as Record<string, string>,
        expand: ["latest_invoice"],
      };

      if (trialDays && trialDays > 0) {
        subscriptionData.trial_period_days = trialDays;
      }

      const subscription =
        await this.stripe.subscriptions.create(subscriptionData);

      return {
        subscriptionId: subscription.id,
        status: subscription.status,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async retrieveSubscription(
    subscriptionId: string
  ): Promise<ISubscriptionResult> {
    try {
      const subscription = await this.stripe.subscriptions.retrieve(
        subscriptionId
      );

      return {
        subscriptionId: subscription.id,
        status: subscription.status,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async updateSubscription(
    subscriptionId: string,
    items: ISubscriptionItem[]
  ): Promise<ISubscriptionResult> {
    try {
      const subscription = await this.stripe.subscriptions.update(
        subscriptionId,
        {
          items: items.map((item) => ({
            price: item.priceId,
            quantity: item.quantity,
          })),
        }
      );

      return {
        subscriptionId: subscription.id,
        status: subscription.status,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      };
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async cancelSubscription(subscriptionId: string): Promise<void> {
    try {
      await this.stripe.subscriptions.cancel(subscriptionId);
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async cancelSubscriptionAtPeriodEnd(
    subscriptionId: string
  ): Promise<void> {
    try {
      await this.stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      });
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async reactivateSubscription(subscriptionId: string): Promise<void> {
    try {
      await this.stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: false,
      });
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  // ==================== INVOICES ====================

  public async createInvoice(
    customerId: string,
    autoAdvance: boolean = false
  ): Promise<Stripe.Invoice> {
    try {
      return await this.stripe.invoices.create({
        customer: customerId,
        auto_advance: autoAdvance,
      });
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async finalizeInvoice(invoiceId: string): Promise<Stripe.Invoice> {
    try {
      return await this.stripe.invoices.finalizeInvoice(invoiceId);
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async payInvoice(invoiceId: string): Promise<Stripe.Invoice> {
    try {
      return await this.stripe.invoices.pay(invoiceId);
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  public async retrieveInvoice(invoiceId: string): Promise<Stripe.Invoice> {
    try {
      return await this.stripe.invoices.retrieve(invoiceId);
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  // ==================== PRODUCTS & PRICES ====================

  public async createProduct(
    name: string,
    description?: string,
    metadata?: Record<string, string>
  ): Promise<Stripe.Product> {
    try {
      return await this.stripe.products.create({
        name,
        description,
        metadata,
      });
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  /**
   * Stripe does NOT support "quarter" as a recurring interval.
   * To bill quarterly, use interval: "month" with interval_count: 3.
   */
  public async createPrice(
    productId: string,
    unitAmount: number,
    currency: string,
    interval?: "month" | "year" | "quarter",
    intervalCount?: number
  ): Promise<Stripe.Price> {
    try {
      const priceData: Stripe.PriceCreateParams = {
        product: productId,
        unit_amount: Math.round(unitAmount * 100), // Convert to cents
        currency: currency.toLowerCase(),
      };

      if (interval) {
        // ✅ FIX: map "quarter" -> { interval: "month", interval_count: 3 }
        if (interval === "quarter") {
          priceData.recurring = {
            interval: "month",
            interval_count: 3,
          };
        } else {
          priceData.recurring = {
            interval, // "month" | "year" (both valid Stripe intervals)
            interval_count: intervalCount || 1,
          };
        }
      }

      return await this.stripe.prices.create(priceData);
    } catch (error) {
      throw this.handleStripeError(error);
    }
  }

  // ==================== WEBHOOK HANDLING ====================

  public constructEvent(payload: string, signature: string): IWebhookEvent {
    try {
      const event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        this.webhookSecret
      );

      return {
        type: event.type,
        data: {
          object: event.data.object as Record<string, unknown>,
        },
      };
    } catch (error) {
      if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
        throw new WebhookError("Invalid webhook signature", signature);
      }
      throw new WebhookError(`Webhook error: ${(error as Error).message}`);
    }
  }

  public async constructEventAsync(
    payload: string,
    signature: string
  ): Promise<IWebhookEvent> {
    return this.constructEvent(payload, signature);
  }

  // ==================== UTILITY METHODS ====================

  private handleStripeError(error: unknown): PaymentError {
    if (error instanceof Stripe.errors.StripeError) {
      return new PaymentError(
        error.message,
        error.code || "stripe_error",
        error.code || undefined
      );
    }
    return new PaymentError((error as Error).message, "unknown_error");
  }

  private getAccountEmail(account: IAccount): string {
    // This would typically come from the user associated with the account
    // For now, return a placeholder that should be replaced with actual implementation
    return `account-${account.id}@placeholder.com`;
  }

  // ==================== HEALTH CHECK ====================

  public async healthCheck(): Promise<{ healthy: boolean; message: string }> {
    try {
      // Try to retrieve account info (lightweight call)
      await this.stripe.accounts.retrieve();
      return { healthy: true, message: "Stripe connection healthy" };
    } catch (error) {
      return {
        healthy: false,
        message: `Stripe connection failed: ${(error as Error).message}`,
      };
    }
  }
}

// Payment Provider Factory
export class PaymentProviderFactory {
  private static providers: Map<string, IPaymentProvider> = new Map();

  public static registerProvider(
    name: string,
    provider: IPaymentProvider
  ): void {
    this.providers.set(name, provider);
  }

  public static getProvider(name: string): IPaymentProvider | undefined {
    return this.providers.get(name);
  }

  public static createStripeProvider(config: StripeConfig): StripePaymentProvider {
    const provider = new StripePaymentProvider(config);
    this.registerProvider("stripe", provider);
    return provider;
  }
}

// Webhook handler types
export type WebhookHandler = (event: IWebhookEvent) => Promise<void>;

export class WebhookRouter {
  private handlers: Map<string, WebhookHandler[]> = new Map();

  public on(eventType: string, handler: WebhookHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler);
  }

  public async handleEvent(event: IWebhookEvent): Promise<void> {
    const handlers = this.handlers.get(event.type) || [];
    const wildcardHandlers = this.handlers.get("*") || [];

    await Promise.all([
      ...handlers.map((handler) => handler(event)),
      ...wildcardHandlers.map((handler) => handler(event)),
    ]);
  }
}
