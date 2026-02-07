"use strict";
/**
 * Shared TypeScript Types and Interfaces
 * Used across frontend and backend for type safety
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.AddOnType = exports.PromotionTarget = exports.PromotionType = exports.PaymentStatus = exports.BillingInterval = exports.SubscriptionStatus = exports.UserRole = void 0;
// ==================== ENUMS ====================
var UserRole;
(function (UserRole) {
    UserRole["ADMIN"] = "admin";
    UserRole["MANAGER"] = "manager";
    UserRole["USER"] = "user";
    UserRole["SUPPORT"] = "support";
})(UserRole || (exports.UserRole = UserRole = {}));
var SubscriptionStatus;
(function (SubscriptionStatus) {
    SubscriptionStatus["ACTIVE"] = "active";
    SubscriptionStatus["CANCELED"] = "canceled";
    SubscriptionStatus["PAST_DUE"] = "past_due";
    SubscriptionStatus["UNPAID"] = "unpaid";
    SubscriptionStatus["TRIALING"] = "trialing";
    SubscriptionStatus["PAUSED"] = "paused";
})(SubscriptionStatus || (exports.SubscriptionStatus = SubscriptionStatus = {}));
var BillingInterval;
(function (BillingInterval) {
    BillingInterval["MONTHLY"] = "monthly";
    BillingInterval["QUARTERLY"] = "quarterly";
    BillingInterval["ANNUAL"] = "annual";
})(BillingInterval || (exports.BillingInterval = BillingInterval = {}));
var PaymentStatus;
(function (PaymentStatus) {
    PaymentStatus["PENDING"] = "pending";
    PaymentStatus["COMPLETED"] = "completed";
    PaymentStatus["FAILED"] = "failed";
    PaymentStatus["REFUNDED"] = "refunded";
    PaymentStatus["PARTIALLY_REFUNDED"] = "partially_refunded";
})(PaymentStatus || (exports.PaymentStatus = PaymentStatus = {}));
var PromotionType;
(function (PromotionType) {
    PromotionType["PERCENTAGE"] = "percentage";
    PromotionType["FIXED_AMOUNT"] = "fixed_amount";
    PromotionType["FREE_TRIAL"] = "free_trial";
    PromotionType["BUNDLE"] = "bundle";
})(PromotionType || (exports.PromotionType = PromotionType = {}));
var PromotionTarget;
(function (PromotionTarget) {
    PromotionTarget["PLAN"] = "plan";
    PromotionTarget["ADDON"] = "addon";
    PromotionTarget["CART"] = "cart";
})(PromotionTarget || (exports.PromotionTarget = PromotionTarget = {}));
var AddOnType;
(function (AddOnType) {
    AddOnType["FEATURE"] = "feature";
    AddOnType["USAGE"] = "usage";
    AddOnType["SUPPORT"] = "support";
    AddOnType["INTEGRATION"] = "integration";
})(AddOnType || (exports.AddOnType = AddOnType = {}));
//# sourceMappingURL=index.js.map