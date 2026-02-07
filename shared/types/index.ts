/**
 * Shared TypeScript Types and Interfaces
 * Used across frontend and backend for type safety
 */

// ==================== ENUMS ====================

export enum UserRole {
  ADMIN = 'admin',
  MANAGER = 'manager',
  USER = 'user',
  SUPPORT = 'support'
}
export type CartItemType = "plan" | "addon";

export enum SubscriptionStatus {
  ACTIVE = 'active',
  CANCELED = 'canceled',
  PAST_DUE = 'past_due',
  UNPAID = 'unpaid',
  TRIALING = 'trialing',
  PAUSED = 'paused'
}

export enum BillingInterval {
  MONTHLY = 'monthly',
  QUARTERLY = 'quarterly',
  ANNUAL = 'annual'
}

export enum PaymentStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
  REFUNDED = 'refunded',
  PARTIALLY_REFUNDED = 'partially_refunded'
}

export enum PromotionType {
  PERCENTAGE = 'percentage',
  FIXED_AMOUNT = 'fixed_amount',
  FREE_TRIAL = 'free_trial',
  BUNDLE = 'bundle'
}

export enum PromotionTarget {
  PLAN = 'plan',
  ADDON = 'addon',
  CART = 'cart'
}

export enum AddOnType {
  FEATURE = 'feature',
  USAGE = 'usage',
  SUPPORT = 'support',
  INTEGRATION = 'integration'
}

// ==================== CORE INTERFACES ====================

export interface IUser {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
  metadata?: Record<string, unknown>;
}

export interface IAccount {
  id: string;
  userId: string;
  companyName?: string;
  billingAddress?: IAddress;
  paymentMethods: IPaymentMethod[];
  defaultPaymentMethodId?: string;
  taxExempt: boolean;
  taxId?: string;
  currency: string;
  timezone: string;
  createdAt: Date;
  stripeCustomerId?: string;
  updatedAt: Date;
}

export interface IAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface IPaymentMethod {
  id: string;
  type: 'card' | 'bank_transfer' | 'paypal';
  last4?: string;
  brand?: string;
  expMonth?: number;
  expYear?: number;
  isDefault: boolean;
  stripePaymentMethodId?: string;
}

export interface ISubscriptionPlan {
  id: string;
  name: string;
  description: string;
  slug: string;
  features: string[];
  basePrice: number;
  billingInterval: BillingInterval;
  tier: number;
  isPublic: boolean;
  maxUsers?: number;
  maxProjects?: number;
  maxStorage?: number;
  trialDays: number;
  setupFee?: number;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  stripePriceId?: string;
}

export interface IAddOn {
  id: string;
  name: string;
  description: string;
  slug: string;
  type: AddOnType;
  price: number;
  billingInterval: BillingInterval;
  unitLabel?: string;
  includedQuantity?: number;
  maxQuantity?: number;
  compatiblePlans: string[];
  dependencies?: string[];
  isPublic: boolean;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
   stripePriceId?: string;
}

export interface ISubscription {
  id: string;
  accountId: string;
  planId: string;
  status: SubscriptionStatus;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  canceledAt?: Date;
  trialStart?: Date;
  trialEnd?: Date;
  quantity: number;
  stripeSubscriptionId?: string;
  addOns: ISubscriptionAddOn[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ISubscriptionAddOn {
  addOnId: string;
  quantity: number;
  unitPrice: number;
}

export interface ICart {
  id: string;
  accountId: string;
  items: ICartItem[];
  couponCode?: string;
  promotionIds: string[];
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}

export interface ICartItem {
  id: string;
  type: 'plan' | 'addon';
  itemId: string;
  quantity: number;
  billingInterval: BillingInterval;
  metadata?: Record<string, unknown>;
}

export interface IOrder {
  id: string;
  accountId: string;
  cartId: string;
  status: PaymentStatus;
  items: IOrderItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  currency: string;
  couponCode?: string;
  appliedPromotions: IAppliedPromotion[];
  paymentIntentId?: string;
  invoiceId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IOrderItem {
  id: string;
  type: 'plan' | 'addon';
  itemId: string;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  billingInterval: BillingInterval;
}

export interface IAppliedPromotion {
  promotionId: string;
  name: string;
  discountAmount: number;
  discountType: PromotionType;
}

export interface IInvoice {
  id: string;
  accountId: string;
  orderId: string;
  stripeInvoiceId?: string;
  invoiceNumber: string;
  status: 'draft' | 'open' | 'paid' | 'uncollectible' | 'void';
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  currency: string;
  dueDate: Date;
  paidAt?: Date;
  pdfUrl?: string;
  lineItems: IInvoiceLineItem[];
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, unknown>;
}
export interface ICartItem {
  id: string;
  type: CartItemType;
  itemId: string;
  quantity: number;
  billingInterval: BillingInterval;
  metadata?: Record<string, unknown>;
}
export interface IInvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface IPromotion {
  id: string;
  code?: string;
  name: string;
  description: string;
  type: PromotionType;
  target: PromotionTarget;
  value: number;
  maxDiscountAmount?: number;
  minPurchaseAmount?: number;
  appliesTo: string[];
  priority: number;
  stackable: boolean;
  usageLimit?: number;
  usageCount: number;
  startDate: Date;
  endDate?: Date;
  requiresCoupon: boolean;
  newCustomersOnly: boolean;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICoupon {
  id: string;
  code: string;
  promotionId: string;
  maxUses?: number;
  usageCount: number;
  expiresAt?: Date;
  createdAt: Date;
}

// ==================== PRICING INTERFACES ====================

export interface IPricingContext {
  accountId: string;
  planId?: string;
  addOnIds?: string[];
  quantities?: Record<string, number>;
  billingInterval: BillingInterval;
  couponCode?: string;
  isNewCustomer: boolean;
  userTier?: number;
  annualCommitment?: boolean;
}

export interface IPricingBreakdown {
  subtotal: number;
  planPrice: number;
  addOnPrices: Record<string, number>;
  discounts: IDiscountBreakdown[];
  taxAmount: number;
  total: number;
  currency: string;
  billingInterval: BillingInterval;
  annualSavings?: number;
}

export interface IDiscountBreakdown {
  promotionId: string;
  name: string;
  amount: number;
  type: PromotionType;
}

export interface ITieredPrice {
  upTo: number;
  unitPrice: number;
}

// ==================== RECOMMENDATION INTERFACES ====================

export interface IRecommendationContext {
  accountId: string;
  currentPlanId?: string;
  currentAddOns: string[];
  usageMetrics?: IUsageMetrics;
  browsingHistory?: string[];
  purchaseHistory?: string[];
}

export interface IUsageMetrics {
  userCount: number;
  projectCount: number;
  storageUsed: number;
  apiCalls: number;
  lastActivityAt: Date;
}

export interface IRecommendation {
  itemId: string;
  itemType: 'plan' | 'addon';
  name: string;
  description: string;
  score: number;
  reason: string;
  price: number;
  savings?: number;
  confidence: number;
}

// ==================== SEARCH INTERFACES ====================

export interface ISearchQuery {
  query: string;
  filters?: ISearchFilters;
  sortBy?: 'relevance' | 'price_asc' | 'price_desc' | 'name' | 'popularity';
  page: number;
  limit: number;
}

export interface ISearchFilters {
  type?: ('plan' | 'addon')[];
  minPrice?: number;
  maxPrice?: number;
  billingInterval?: BillingInterval[];
  features?: string[];
}

export interface ISearchResult {
  items: ISearchResultItem[];
  total: number;
  page: number;
  totalPages: number;
  facets?: ISearchFacets;
}

export interface ISearchResultItem {
  id: string;
  type: 'plan' | 'addon';
  name: string;
  description: string;
  price: number;
  billingInterval: BillingInterval;
  relevanceScore: number;
  highlights?: string[];
}

export interface ISearchFacets {
  types: { value: string; count: number }[];
  priceRanges: { min: number; max: number; count: number }[];
  billingIntervals: { value: string; count: number }[];
}
export interface ISearchableDocument {
  id: string;
  type: "plan" | "addon";
  name: string;
  description: string;
  price: number;
  billingInterval: BillingInterval;
  features?: string[];
  popularity?: number;
  createdAt: Date;
}

// ==================== ANALYTICS INTERFACES ====================

export interface IAnalyticsEvent {
  id: string;
  eventType: string;
  accountId?: string;
  userId?: string;
  sessionId?: string;
  properties: Record<string, unknown>;
  timestamp: Date;
}

// ==================== API RESPONSE INTERFACES ====================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    timestamp: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ==================== AUTH INTERFACES ====================

export interface IAuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface ILoginCredentials {
  email: string;
  password: string;
}

export interface IRegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  companyName?: string;
}

export interface IJWTPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat: number;
  exp: number;
}
