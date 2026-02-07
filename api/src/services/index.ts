/**
 * Services Index - Export all service classes
 */

export { 
  StripePaymentProvider, 
  PaymentProviderFactory,
  PaymentError,
  WebhookError,
  WebhookRouter,
  type WebhookHandler,
  type StripeConfig 
} from './PaymentProvider';

export { 
  PricingEngine, 
  PricingEngineFactory,
  type VolumeTierConfig,
  type BundleConfig,
  type IPricingStrategy,
  NewCustomerPricingStrategy,
} from './PricingEngine';

export { 
  PromotionEngine, 
  PromotionEngineFactory,
  type PromotionEngineConfig,
  type ConflictResolutionResult,
  type IPromotionRule,
  MinimumPurchaseRule,
} from './PromotionEngine';

export { 
  RecommendationEngine, 
  RecommendationEngineFactory,
  CollaborativeFiltering,
  type ScoringResult,
  type PopularityData,
} from './RecommendationEngine';

export { 
  TaxCalculator, 
  TaxCalculatorFactory,
  type TaxRateConfig,
} from './TaxCalculator';

export { 
  SearchIndex, 
  SearchIndexFactory,
  SearchSuggester,
} from './SearchIndex';

export { 
  CheckoutService, 
  CheckoutServiceFactory,
  type CheckoutConfig,
  type CheckoutResult,
  type ValidationResult,
} from './CheckoutService';
