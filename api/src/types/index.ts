/**
 * Backend-specific Types and Interfaces
 * Extends shared types with implementation-specific details
 */

import type {
  IUser,
  IAccount,
  ISubscriptionPlan,
  IAddOn,
  ISubscription,
  ICart,
  ICartItem as SharedCartItem,
  IOrder,
  IInvoice,
  IPromotion,
  ICoupon,
  IAnalyticsEvent,
  IPricingContext,
  IPricingBreakdown,
  IRecommendation,
  IRecommendationContext,
  ISearchQuery,
  ISearchResult,
  ISearchableDocument,
  IPaymentMethod as SharedPaymentMethod,
  IAuthTokens,
  ILoginCredentials,
  IRegisterData,
  IJWTPayload,
  UserRole,
  PaymentStatus,
  SubscriptionStatus,
} from "../../../shared/types";
import type { IAddress } from "../../../shared/types";
import type { Cart } from "../models"; // if this causes a circular import, use Option 2 below.
// ==================== DATABASE MODEL INTERFACES ====================

export interface DatabaseModel<T> {
  findById(id: string): Promise<T | null>;
  findOne(filters: Partial<T>): Promise<T | null>;
  find(filters?: Partial<T>): Promise<T[]>;
  create(data: Omit<T, "id" | "createdAt" | "updatedAt">): Promise<T>;
  update(id: string, data: Partial<T>): Promise<T | null>;
  delete(id: string): Promise<boolean>;
}

// ==================== SERVICE INTERFACES (SOLID - Dependency Inversion) ====================

export interface IEmailService {
  send(to: string, subject: string, body: string): Promise<void>;
  sendTemplate(
    to: string,
    templateId: string,
    data: Record<string, unknown>
  ): Promise<void>;
}

export interface ICacheService {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttl?: number): Promise<void>;
  delete(key: string): Promise<void>;
  clear(pattern?: string): Promise<void>;
}

export interface ILoggerService {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, error?: Error, meta?: Record<string, unknown>): void;
}

export interface IEventBus {
  publish(event: string, payload: unknown): Promise<void>;
  subscribe(event: string, handler: (payload: unknown) => void): void;
}

// ==================== REPOSITORY INTERFACES ====================

export interface IUserRepository extends DatabaseModel<IUser> {
  findByEmail(email: string): Promise<IUser | null>;
  updateLastLogin(userId: string): Promise<void>;
  updatePassword(userId: string, passwordHash: string): Promise<void>;
}

export interface IAccountRepository extends DatabaseModel<IAccount> {
  findByUserId(userId: string): Promise<IAccount | null>;
  addPaymentMethod(
    accountId: string,
    paymentMethod: SharedPaymentMethod
  ): Promise<IAccount>;
  removePaymentMethod(
    accountId: string,
    paymentMethodId: string
  ): Promise<IAccount>;
}

export interface IPlanRepository extends DatabaseModel<ISubscriptionPlan> {
  findBySlug(slug: string): Promise<ISubscriptionPlan | null>;
  findPublic(): Promise<ISubscriptionPlan[]>;
  findByTier(tier: number): Promise<ISubscriptionPlan[]>;
}

export interface IAddOnRepository extends DatabaseModel<IAddOn> {
  findBySlug(slug: string): Promise<IAddOn | null>;
  findByPlanCompatibility(planId: string): Promise<IAddOn[]>;
  findPublic(): Promise<IAddOn[]>;
}

export interface ISubscriptionRepository extends DatabaseModel<ISubscription> {
  findByAccountId(accountId: string): Promise<ISubscription[]>;
  findActiveByAccountId(accountId: string): Promise<ISubscription | null>;
  updateStatus(id: string, status: SubscriptionStatus): Promise<ISubscription>;
  cancelAtPeriodEnd(id: string): Promise<ISubscription>;
  reactivate(id: string): Promise<ISubscription>;
}

export interface ICartRepository extends DatabaseModel<ICart> {
  findByAccountId(accountId: string): Promise<ICart | null>;
  addItem(cartId: string, item: SharedCartItem): Promise<ICart>;
  removeItem(cartId: string, itemId: string): Promise<ICart>;
  clear(cartId: string): Promise<ICart>;
}

export interface IOrderRepository extends DatabaseModel<IOrder> {
  findByAccountId(accountId: string, page: number, limit: number): Promise<IOrder[]>;
  updateStatus(id: string, status: PaymentStatus): Promise<IOrder>;
}

export interface IInvoiceRepository extends DatabaseModel<IInvoice> {
  findByAccountId(accountId: string): Promise<IInvoice[]>;
  findByOrderId(orderId: string): Promise<IInvoice | null>;
  markAsPaid(id: string): Promise<IInvoice>;
}

export interface IPromotionRepository extends DatabaseModel<IPromotion> {
  findActive(date?: Date): Promise<IPromotion[]>;
  findByCode(code: string): Promise<IPromotion | null>;
  incrementUsage(id: string): Promise<void>;
}

export interface ICouponRepository extends DatabaseModel<ICoupon> {
  findByCode(code: string): Promise<ICoupon | null>;
  incrementUsage(id: string): Promise<void>;
}

export interface IAnalyticsRepository {
  track(event: IAnalyticsEvent): Promise<void>;
  aggregate(
    eventType: string,
    timeframe: { start: Date; end: Date }
  ): Promise<unknown>;
}

// ==================== PAYMENT INTERFACES ====================

export interface IPaymentProvider {
  readonly name: string;
  createCustomer(account: IAccount): Promise<string>;
  createPaymentIntent(
    amount: number,
    currency: string,
    customerId: string,
    metadata?: Record<string, unknown>
  ): Promise<IPaymentIntent>;
  confirmPayment(paymentIntentId: string): Promise<IPaymentResult>;
  createSubscription(
    customerId: string,
    items: ISubscriptionItem[],
    trialDays?: number
  ): Promise<ISubscriptionResult>;
  cancelSubscription(subscriptionId: string): Promise<void>;
  constructEvent(payload: string, signature: string): IWebhookEvent;
}

export interface IPaymentIntent {
  id: string;
  clientSecret: string;
  amount: number;
  currency: string;
  status: string;
}

export interface IPaymentResult {
  success: boolean;
  paymentIntentId: string;
  status: string;
  error?: string;
}

export interface ISubscriptionItem {
  priceId: string;
  quantity: number;
}

export interface ISubscriptionResult {
  subscriptionId: string;
  status: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
}

export interface IWebhookEvent {
  type: string;
  data: {
    object: Record<string, unknown>;
  };
}

// ==================== PRICING ENGINE INTERFACES ====================

export interface IPricingEngine {
  calculatePrice(context: IPricingContext): Promise<IPricingBreakdown>;
  calculatePlanPrice(planId: string, billingInterval: string, quantity: number): Promise<number>;
  calculateAddOnPrice(addOnId: string, quantity: number): Promise<number>;
  getVolumeDiscount(tier: number, quantity: number): number;
  getAnnualDiscount(monthlyPrice: number): number;
}

export interface IPromotionEngine {
  evaluatePromotions(context: IPricingContext, promotions: IPromotion[]): IEligiblePromotion[];
  applyPromotions(baseAmount: number, promotions: IEligiblePromotion[]): IAppliedDiscount[];
  resolveConflicts(promotions: IEligiblePromotion[]): { selected: IEligiblePromotion[]; rejected: IEligiblePromotion[] };
  calculateSavings(originalAmount: number, discountedAmount: number): number;
}

export interface IEligiblePromotion {
  promotion: IPromotion;
  eligible: boolean;
  reason?: string;
  estimatedDiscount: number;
}

export interface IAppliedDiscount {
  promotionId: string;
  name: string;
  amount: number;
  type: string;
}

// ==================== TAX INTERFACES ====================

export interface ITaxCalculator {
  calculateTax(amount: number, country: string, region?: string, taxId?: string): Promise<ITaxResult>;
  validateTaxId(taxId: string, country: string): Promise<boolean>;
  getTaxRate(country: string, region?: string): number;
}

export interface ITaxResult {
  amount: number;
  rate: number;
  country: string;
  region?: string;
  taxId?: string;
  exempt: boolean;
}

// ==================== RECOMMENDATION ENGINE INTERFACES ====================

export interface IRecommendationEngine {
  getRecommendations(context: IRecommendationContext, limit?: number): Promise<IRecommendation[]>;
  scorePlan(plan: ISubscriptionPlan, context: IRecommendationContext): number;
  scoreAddOn(addOn: IAddOn, context: IRecommendationContext): number;
  getUpgradeRecommendations(accountId: string): Promise<IRecommendation[]>;
  getAddOnRecommendations(accountId: string): Promise<IRecommendation[]>;
}

export interface IScoringWeights {
  usageFit: number;
  priceValue: number;
  popularity: number;
  compatibility: number;
  recency: number;
}

// ==================== SEARCH INTERFACES ====================

export interface ISearchIndex {
  search(query: ISearchQuery): Promise<ISearchResult>;
  indexDocument(doc: ISearchableDocument): Promise<void>;
  removeDocument(id: string): Promise<void>;
  buildIndex(): Promise<void>;
}

// ✅ IMPORTANT: DO NOT redeclare ISearchableDocument here.
// It is imported from shared/types to prevent mismatched optional fields.

// ==================== SECURITY INTERFACES ====================

export interface IAuthService {
  login(credentials: ILoginCredentials): Promise<IAuthResult>;
  register(data: IRegisterData): Promise<IAuthResult>;
  refreshToken(refreshToken: string): Promise<IAuthResult>;
  logout(userId: string): Promise<void>;
  verifyToken(token: string): Promise<IJWTPayload>;
}

export interface IAuthResult {
  success: boolean;
  tokens?: IAuthTokens;
  user?: IUser;
  error?: string;
}

export interface IRateLimiter {
  checkLimit(key: string, limit: number, window: number): Promise<IRateLimitResult>;
}

export interface IRateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

export interface IRBACService {
  checkPermission(userRole: UserRole, resource: string, action: string): boolean;
  getPermissions(role: UserRole): string[];
}

// ==================== REQUEST/RESPONSE INTERFACES ====================

export interface AuthenticatedRequest {
  user: IJWTPayload;
  params: Record<string, string>;
  query: Record<string, string>;
  body: unknown;
}
// ==================== CHECKOUT INTERFACES ====================


export interface ICheckoutService {
  processCheckout(
    cart: Cart,
    accountId: string,
    paymentMethodId: string,
    billingAddress?: IAddress
  ): Promise<{
    success: boolean;
    order?: IOrder;
    invoice?: IInvoice;
    paymentIntent?: { id: string; clientSecret: string };
    error?: { code: string; message: string };
  }>;
}