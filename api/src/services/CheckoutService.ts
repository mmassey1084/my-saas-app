/**
 * CheckoutService - Orchestrates the checkout process
 * Coordinates between Cart, PricingEngine, PromotionEngine, TaxCalculator, and PaymentProvider
 * Follows the Facade Pattern to simplify the complex checkout flow
 */

import {
  IPricingEngine,
  IPromotionEngine,
  ITaxCalculator,
  IPaymentProvider,
  ICheckoutService,
} from "../types";
import {
  IOrder,
  IInvoice,
  IPricingContext,
  IAddress,
  BillingInterval,
} from "../../../shared/types";

import { Cart, Order, Invoice } from "../models";

// Checkout configuration
export interface CheckoutConfig {
  defaultCurrency: string;
  defaultCountry: string;
  enableTaxCalculation: boolean;
  enablePromotionEngine: boolean;
  requireBillingAddress: boolean;
}

// Checkout result
export interface CheckoutResult {
  success: boolean;
  order?: IOrder;
  invoice?: IInvoice;
  paymentIntent?: {
    id: string;
    clientSecret: string;
  };
  error?: {
    code: string;
    message: string;
  };
}

// Validation result
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export class CheckoutService implements ICheckoutService {
  private pricingEngine: IPricingEngine;
  private promotionEngine: IPromotionEngine;
  private taxCalculator: ITaxCalculator;
  private paymentProvider: IPaymentProvider;
  private config: CheckoutConfig;

  // Repositories (would be injected)
  private planRepository: {
    findById(
      id: string
    ): Promise<
      | {
          id: string;
          name: string;
          description: string;
          basePrice: number;
          billingInterval: BillingInterval;
        }
      | null
    >;
  };

  private addOnRepository: {
    findById(
      id: string
    ): Promise<
      | {
          id: string;
          name: string;
          description: string;
          price: number;
          billingInterval: BillingInterval;
        }
      | null
    >;
  };

  // ✅ FIX: add update() to the repo types (so .update(...) is valid)
  private orderRepository: {
    create(data: Partial<IOrder>): Promise<IOrder>;
    update(id: string, data: Partial<IOrder>): Promise<IOrder | null>;
  };

  private invoiceRepository: {
    create(data: Partial<IInvoice>): Promise<IInvoice>;
    update(id: string, data: Partial<IInvoice>): Promise<IInvoice | null>;
  };

  constructor(
    pricingEngine: IPricingEngine,
    promotionEngine: IPromotionEngine,
    taxCalculator: ITaxCalculator,
    paymentProvider: IPaymentProvider,
    config?: Partial<CheckoutConfig>,
    repositories?: {
      planRepository: {
        findById(
          id: string
        ): Promise<
          | {
              id: string;
              name: string;
              description: string;
              basePrice: number;
              billingInterval: BillingInterval;
            }
          | null
        >;
      };
      addOnRepository: {
        findById(
          id: string
        ): Promise<
          | {
              id: string;
              name: string;
              description: string;
              price: number;
              billingInterval: BillingInterval;
            }
          | null
        >;
      };

      // ✅ FIX: add update() here too
      orderRepository: {
        create(data: Partial<IOrder>): Promise<IOrder>;
        update(id: string, data: Partial<IOrder>): Promise<IOrder | null>;
      };
      invoiceRepository: {
        create(data: Partial<IInvoice>): Promise<IInvoice>;
        update(id: string, data: Partial<IInvoice>): Promise<IInvoice | null>;
      };
    }
  ) {
    this.pricingEngine = pricingEngine;
    this.promotionEngine = promotionEngine;
    this.taxCalculator = taxCalculator;
    this.paymentProvider = paymentProvider;

    this.config = {
      defaultCurrency: "USD",
      defaultCountry: "US",
      enableTaxCalculation: true,
      enablePromotionEngine: true,
      requireBillingAddress: true,
      ...config,
    };

    if (repositories) {
      this.planRepository = repositories.planRepository;
      this.addOnRepository = repositories.addOnRepository;
      this.orderRepository = repositories.orderRepository;
      this.invoiceRepository = repositories.invoiceRepository;
    }
  }

  // ==================== MAIN CHECKOUT FLOW ====================

  /**
   * Process checkout from cart to order
   * Orchestrates the entire checkout flow
   */
  public async processCheckout(
    cart: Cart,
    accountId: string,
    paymentMethodId: string,
    billingAddress?: IAddress
  ): Promise<CheckoutResult> {
    try {
      // Step 1: Validate cart
      const validation = await this.validateCheckout(cart, billingAddress);
      if (!validation.valid) {
        return {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: validation.errors.join(", "),
          },
        };
      }

      // Step 2: Calculate pricing
      const pricing = await this.calculatePricing(cart, accountId);

      // Step 3: Create order
      const order = await this.createOrder(cart, pricing, accountId);

      // Step 4: Create invoice
      const invoice = await this.createInvoice(order);

      // Step 5: Process payment
      const paymentResult = await this.processPayment(
        order,
        paymentMethodId,
        accountId
      );

      if (!paymentResult.success) {
        // Mark order as failed
        order.markAsFailed(paymentResult.error);

        // ✅ Now valid because orderRepository has update()
        await this.orderRepository.update(order.id, order.toJSON());

        return {
          success: false,
          error: {
            code: "PAYMENT_FAILED",
            message: paymentResult.error || "Payment processing failed",
          },
        };
      }

      // Step 6: Mark order and invoice as completed
      order.markAsCompleted(paymentResult.paymentIntentId);
      await this.orderRepository.update(order.id, order.toJSON());

      invoice.markAsPaid();
      await this.invoiceRepository.update(invoice.id, invoice.toJSON());

      return {
        success: true,
        order: order.toJSON(),
        invoice: invoice.toJSON(),
        paymentIntent: paymentResult.paymentIntentId
          ? {
              id: paymentResult.paymentIntentId,
              clientSecret: "", // Would come from payment provider
            }
          : undefined,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: "CHECKOUT_ERROR",
          message: (error as Error).message,
        },
      };
    }
  }

  // ==================== VALIDATION ====================

  public async validateCheckout(
    cart: Cart,
    billingAddress?: IAddress
  ): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate cart
    const cartValidation = cart.validate();
    if (!cartValidation.valid) {
      errors.push(...cartValidation.errors);
    }

    // Check if cart is expired
    if (cart.isExpired()) {
      errors.push("Cart has expired. Please refresh and try again.");
    }

    // Validate billing address if required
    if (this.config.requireBillingAddress && !billingAddress) {
      errors.push("Billing address is required");
    }

    if (billingAddress) {
      if (!billingAddress.line1) errors.push("Billing address line 1 is required");
      if (!billingAddress.city) errors.push("Billing city is required");
      if (!billingAddress.country) errors.push("Billing country is required");
    }

    // Validate items exist and are available
    for (const item of cart.items) {
      if (item.type === "plan") {
        const plan = await this.planRepository.findById(item.itemId);
        if (!plan) {
          errors.push(`Plan ${item.itemId} not found`);
        }
      } else {
        const addOn = await this.addOnRepository.findById(item.itemId);
        if (!addOn) {
          errors.push(`Add-on ${item.itemId} not found`);
        }
      }
    }

    // Warnings
    if (!cart.hasPlan()) {
      warnings.push("No subscription plan selected");
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  // ==================== PRICING CALCULATION ====================

  public async calculatePricing(
    cart: Cart,
    accountId: string,
    isNewCustomer: boolean = false
  ): Promise<{
    subtotal: number;
    discountAmount: number;
    taxAmount: number;
    total: number;
    appliedDiscounts: Array<{
      promotionId: string;
      name: string;
      amount: number;
      type: string;
    }>;
  }> {
    // Build pricing context
    const context: IPricingContext = {
      accountId,
      planId: cart.getPlanId(),
      addOnIds: cart.getAddOnItems().map((item) => item.itemId),
      quantities: this.buildQuantities(cart),
      billingInterval:
        cart.getPlanItem()?.billingInterval || BillingInterval.MONTHLY,
      couponCode: cart.couponCode,
      isNewCustomer,
    };

    // Get base pricing from PricingEngine
    const pricingBreakdown = await this.pricingEngine.calculatePrice(context);

    // Apply promotions if enabled
    let discountAmount = 0;
    const appliedDiscounts: Array<{
      promotionId: string;
      name: string;
      amount: number;
      type: string;
    }> = [];

    if (this.config.enablePromotionEngine) {
      // This would fetch active promotions from repository
      const promotions: any[] = []; // Placeholder
      const eligiblePromotions = this.promotionEngine.evaluatePromotions(
        context,
        promotions
      );
      const discounts = this.promotionEngine.applyPromotions(
        pricingBreakdown.subtotal,
        eligiblePromotions
      );

      discountAmount = discounts.reduce((sum, d) => sum + d.amount, 0);
      appliedDiscounts.push(...discounts);
    }

    // Calculate tax if enabled
    let taxAmount = 0;
    if (this.config.enableTaxCalculation) {
      // This would get billing address from account
      const taxResult = await this.taxCalculator.calculateTax(
        pricingBreakdown.subtotal - discountAmount,
        this.config.defaultCountry
      );
      taxAmount = taxResult.amount;
    }

    const total = pricingBreakdown.subtotal - discountAmount + taxAmount;

    return {
      subtotal: pricingBreakdown.subtotal,
      discountAmount,
      taxAmount,
      total,
      appliedDiscounts,
    };
  }

  // ==================== ORDER CREATION ====================

  private async createOrder(
    cart: Cart,
    pricing: {
      subtotal: number;
      discountAmount: number;
      taxAmount: number;
      total: number;
      appliedDiscounts: Array<{
        promotionId: string;
        name: string;
        amount: number;
        type: string;
      }>;
    },
    accountId: string
  ): Promise<Order> {
    // Build order items
    const orderItems = await Promise.all(
      cart.items.map(async (item) => {
        if (item.type === "plan") {
          const plan = await this.planRepository.findById(item.itemId);
          return {
            id: crypto.randomUUID(),
            type: "plan" as const,
            itemId: item.itemId,
            name: plan?.name || "Unknown Plan",
            description: plan?.description || "",
            quantity: item.quantity,
            unitPrice: plan?.basePrice || 0,
            totalPrice: (plan?.basePrice || 0) * item.quantity,
            billingInterval: item.billingInterval,
          };
        } else {
          const addOn = await this.addOnRepository.findById(item.itemId);
          return {
            id: crypto.randomUUID(),
            type: "addon" as const,
            itemId: item.itemId,
            name: addOn?.name || "Unknown Add-on",
            description: addOn?.description || "",
            quantity: item.quantity,
            unitPrice: addOn?.price || 0,
            totalPrice: (addOn?.price || 0) * item.quantity,
            billingInterval: item.billingInterval,
          };
        }
      })
    );

    const order = Order.create({
      accountId,
      cartId: cart.id,
      items: orderItems,
      subtotal: pricing.subtotal,
      discountAmount: pricing.discountAmount,
      taxAmount: pricing.taxAmount,
      total: pricing.total,
      currency: this.config.defaultCurrency,
      couponCode: cart.couponCode,
      appliedPromotions: pricing.appliedDiscounts.map((d) => ({
        promotionId: d.promotionId,
        name: d.name,
        discountAmount: d.amount,
        discountType: d.type as any,
      })),
    });

    return this.orderRepository.create(order.toJSON()) as any;
  }

  // ==================== INVOICE CREATION ====================

  private async createInvoice(order: Order): Promise<Invoice> {
    const invoice = Invoice.fromOrder(order.toJSON());
    return this.invoiceRepository.create(invoice.toJSON()) as any;
  }

  // ==================== PAYMENT PROCESSING ====================

  private async processPayment(
    order: Order,
    paymentMethodId: string,
    accountId: string
  ): Promise<{
    success: boolean;
    paymentIntentId?: string;
    error?: string;
  }> {
    try {
      // This would get the Stripe customer ID from the account
      const stripeCustomerId = ""; // Placeholder

      const paymentIntent = await this.paymentProvider.createPaymentIntent(
        order.total,
        order.currency,
        stripeCustomerId,
        {
          orderId: order.id,
          accountId,
        }
      );

      // Confirm payment (in production, this might be done client-side)
      const result = await this.paymentProvider.confirmPayment(paymentIntent.id);

      return {
        success: result.success,
        paymentIntentId: result.paymentIntentId,
        error: result.error,
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message,
      };
    }
  }

  // ==================== UTILITY METHODS ====================

  private buildQuantities(cart: Cart): Record<string, number> {
    const quantities: Record<string, number> = {};
    for (const item of cart.items) {
      quantities[item.itemId] = item.quantity;
    }
    return quantities;
  }

  public async getCheckoutSummary(
    cart: Cart,
    accountId: string
  ): Promise<{
    items: Array<{ name: string; quantity: number; price: number }>;
    subtotal: number;
    discounts: Array<{ name: string; amount: number }>;
    tax: number;
    total: number;
  }> {
    const pricing = await this.calculatePricing(cart, accountId);

    const items = await Promise.all(
      cart.items.map(async (item) => {
        if (item.type === "plan") {
          const plan = await this.planRepository.findById(item.itemId);
          return {
            name: plan?.name || "Unknown Plan",
            quantity: item.quantity,
            price: (plan?.basePrice || 0) * item.quantity,
          };
        } else {
          const addOn = await this.addOnRepository.findById(item.itemId);
          return {
            name: addOn?.name || "Unknown Add-on",
            quantity: item.quantity,
            price: (addOn?.price || 0) * item.quantity,
          };
        }
      })
    );

    return {
      items,
      subtotal: pricing.subtotal,
      discounts: pricing.appliedDiscounts.map((d) => ({
        name: d.name,
        amount: d.amount,
      })),
      tax: pricing.taxAmount,
      total: pricing.total,
    };
  }
}

// Checkout Service Factory
export class CheckoutServiceFactory {
  public static create(
    pricingEngine: IPricingEngine,
    promotionEngine: IPromotionEngine,
    taxCalculator: ITaxCalculator,
    paymentProvider: IPaymentProvider,
    config?: Partial<CheckoutConfig>,
    repositories?: {
      planRepository: {
        findById(
          id: string
        ): Promise<
          | {
              id: string;
              name: string;
              description: string;
              basePrice: number;
              billingInterval: BillingInterval;
            }
          | null
        >;
      };
      addOnRepository: {
        findById(
          id: string
        ): Promise<
          | {
              id: string;
              name: string;
              description: string;
              price: number;
              billingInterval: BillingInterval;
            }
          | null
        >;
      };
      orderRepository: {
        create(data: Partial<IOrder>): Promise<IOrder>;
        update(id: string, data: Partial<IOrder>): Promise<IOrder | null>;
      };
      invoiceRepository: {
        create(data: Partial<IInvoice>): Promise<IInvoice>;
        update(id: string, data: Partial<IInvoice>): Promise<IInvoice | null>;
      };
    }
  ): CheckoutService {
    return new CheckoutService(
      pricingEngine,
      promotionEngine,
      taxCalculator,
      paymentProvider,
      config,
      repositories
    );
  }
}


