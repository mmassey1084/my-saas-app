# SaaS Commerce Platform - Architecture Documentation

## Table of Contents
1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [OOP Architecture](#oop-architecture)
4. [Database Schema](#database-schema)
5. [API Routes](#api-routes)
6. [Core Algorithms](#core-algorithms)
7. [Security](#security)
8. [Testing](#testing)

---

## Overview

This is a modern SaaS e-commerce platform built with Object-Oriented Programming principles. It supports subscription plans, add-ons, dynamic pricing, promotions, and a complete checkout flow.

### Key Features
- **Subscription Management**: Plans with tiered pricing, trials, and upgrades
- **Add-On System**: Compatible add-ons with dependency resolution
- **Dynamic Pricing**: Volume discounts, annual discounts, bundle pricing
- **Promotion Engine**: Priority-based promotion evaluation with conflict resolution
- **Recommendation Engine**: Content-based scoring for personalized recommendations
- **Full-Text Search**: Efficient search with relevance scoring and faceting

---

## Tech Stack

### Frontend
- **React 19** with TypeScript
- **Vite** for build tooling
- **Tailwind CSS** for styling
- **shadcn/ui** for UI components

### Backend
- **Node.js** with Express
- **TypeScript** for type safety
- **PostgreSQL** for database
- **Stripe** for payments
- **JWT** for authentication

### Development Tools
- **Jest** for testing
- **ESLint** for linting
- **Git** for version control

---

## OOP Architecture

### Core Classes

```
┌─────────────────────────────────────────────────────────────────┐
│                        CORE MODELS                               │
├─────────────────────────────────────────────────────────────────┤
│  User          - Authentication and profile management          │
│  Account       - Billing, payment methods, subscriptions        │
│  SubscriptionPlan - Plan configuration and pricing              │
│  AddOn         - Add-on products with compatibility             │
│  Cart          - Shopping cart with validation                  │
│  Order         - Order processing and status management         │
│  Invoice       - Billing documents                              │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      SERVICE CLASSES                             │
├─────────────────────────────────────────────────────────────────┤
│  PricingEngine       - Dynamic pricing calculations             │
│  PromotionEngine     - Promotion evaluation and application     │
│  RecommendationEngine - Personalized recommendations            │
│  TaxCalculator       - Tax calculation by jurisdiction          │
│  SearchIndex         - Full-text search with relevance          │
│  CheckoutService     - Orchestrates checkout flow               │
│  StripePaymentProvider - Payment processing                     │
└─────────────────────────────────────────────────────────────────┘
```

### Class Diagrams

#### User & Account
```
┌─────────────┐         ┌─────────────┐
│    User     │◄───────►│   Account   │
├─────────────┤    1:1  ├─────────────┤
│ id          │         │ id          │
│ email       │         │ userId      │
│ passwordHash│         │ companyName │
│ firstName   │         │ billingAddr │
│ lastName    │         │ paymentMeth │
│ role        │         │ taxExempt   │
│ createdAt   │         │ stripeCustId│
└─────────────┘         └─────────────┘
```

#### Cart & Order Flow
```
┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐
│  Cart   │───►│ Checkout│───►│  Order  │───►│ Invoice │
├─────────┤    ├─────────┤    ├─────────┤    ├─────────┤
│ items   │    │ validate│    │ items   │    │ lineItems│
│ coupon  │    │ pricing │    │ subtotal│    │ subtotal │
│ promoIds│    │ payment │    │ discount│    │ tax      │
│ expires │    │ create  │    │ tax     │    │ total    │
└─────────┘    └─────────┘    │ total   │    │ status   │
                              │ status  │    └─────────┘
                              └─────────┘
```

---

## Database Schema

### Entity Relationship Diagram

```
┌──────────────┐     ┌──────────────┐     ┌──────────────────┐
│    users     │     │   accounts   │     │  subscriptions   │
├──────────────┤     ├──────────────┤     ├──────────────────┤
│ id (PK)      │◄────┤ id (PK)      │◄────┤ id (PK)          │
│ email        │ 1:1 │ user_id (FK) │ 1:N │ account_id (FK)  │
│ password_hash│     │ company_name │     │ plan_id (FK)     │
│ role         │     │ billing_addr │     │ status           │
│ created_at   │     │ tax_exempt   │     │ current_period_* │
└──────────────┘     └──────────────┘     └──────────────────┘
                                                 │
                    ┌──────────────────┐        │
                    │ subscription_plans│◄───────┘
                    ├──────────────────┤
                    │ id (PK)          │
                    │ name             │
                    │ slug             │
                    │ base_price       │
                    │ billing_interval │
                    │ tier             │
                    └──────────────────┘

┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   add_ons    │     │    carts     │     │    orders    │
├──────────────┤     ├──────────────┤     ├──────────────┤
│ id (PK)      │     │ id (PK)      │     │ id (PK)      │
│ name         │     │ account_id   │────►│ account_id   │
│ price        │     │ items (JSON) │     │ cart_id      │
│ type         │     │ coupon_code  │     │ items (JSON) │
│ compatible   │     │ expires_at   │     │ total        │
└──────────────┘     └──────────────┘     │ status       │
                                          └──────────────┘
                                                 │
                                          ┌──────────────┐
                                          │   invoices   │
                                          ├──────────────┤
                                          │ id (PK)      │
                                          │ order_id     │
                                          │ invoice_num  │
                                          │ total        │
                                          │ status       │
                                          └──────────────┘
```

### Key Tables

| Table | Purpose |
|-------|---------|
| `users` | Authentication and user profiles |
| `accounts` | Billing information and payment methods |
| `subscription_plans` | Plan definitions and pricing |
| `add_ons` | Add-on product catalog |
| `subscriptions` | Active customer subscriptions |
| `carts` | Shopping cart data |
| `orders` | Order history |
| `invoices` | Billing documents |
| `promotions` | Promotion rules |
| `coupons` | Coupon codes |
| `analytics_events` | Tracking and analytics |

---

## API Routes

### Authentication
```
POST   /api/auth/register          - Register new user
POST   /api/auth/login             - Login user
POST   /api/auth/logout            - Logout user
POST   /api/auth/refresh           - Refresh access token
GET    /api/auth/me                - Get current user
PUT    /api/auth/me                - Update profile
POST   /api/auth/change-password   - Change password
```

### Plans
```
GET    /api/plans                  - List all plans
GET    /api/plans/:id              - Get plan details
POST   /api/plans                  - Create plan (Admin)
PUT    /api/plans/:id              - Update plan (Admin)
DELETE /api/plans/:id              - Delete plan (Admin)
GET    /api/plans/:id/compatible-addons - Get compatible add-ons
```

### Cart
```
GET    /api/cart                   - Get cart
POST   /api/cart/items             - Add item to cart
PUT    /api/cart/items/:id         - Update item quantity
DELETE /api/cart/items/:id         - Remove item
POST   /api/cart/coupon            - Apply coupon
DELETE /api/cart/coupon            - Remove coupon
DELETE /api/cart                   - Clear cart
GET    /api/cart/summary           - Get cart summary
POST   /api/cart/validate          - Validate cart
```

### Checkout
```
POST   /api/checkout               - Process checkout
GET    /api/checkout/summary       - Get checkout summary
POST   /api/checkout/validate      - Validate checkout
```

### Webhooks
```
POST   /api/webhooks/stripe        - Stripe webhooks
POST   /api/webhooks/test          - Test webhook
```

---

## Core Algorithms

### 1. Dynamic Pricing Algorithm

**Time Complexity**: O(n + m) where n = volume tiers, m = add-ons

```typescript
// Pseudocode
function calculatePrice(context):
  subtotal = 0
  
  // Plan price with volume discount
  if context.planId:
    plan = getPlan(context.planId)
    price = applyVolumeDiscount(plan.basePrice, context.quantity)
    price = applyBillingInterval(price, context.billingInterval)
    subtotal += price
  
  // Add-on prices
  for addOnId in context.addOnIds:
    addOn = getAddOn(addOnId)
    price = applyVolumeDiscount(addOn.price, context.quantity)
    subtotal += price
  
  // Bundle discounts
  subtotal -= calculateBundleDiscount(context.addOnIds)
  
  return subtotal
```

**Volume Discount Tiers**:
| Quantity | Discount |
|----------|----------|
| 1-5      | 0%       |
| 6-20     | 10%      |
| 21-50    | 20%      |
| 51-100   | 30%      |
| 100+     | 40%      |

### 2. Promotion Engine

**Time Complexity**: O(n log n) for sorting + O(n) for evaluation

```typescript
// Pseudocode
function applyPromotions(baseAmount, promotions):
  // Sort by priority (highest first)
  sorted = promotions.sort((a, b) => b.priority - a.priority)
  
  eligible = []
  for promo in sorted:
    if isEligible(promo, context):
      eligible.push(promo)
  
  // Resolve conflicts
  selected = resolveConflicts(eligible)
  
  // Apply promotions up to max discount
  discounts = []
  totalDiscount = 0
  maxDiscount = baseAmount * MAX_DISCOUNT_PERCENT
  
  for promo in selected:
    if totalDiscount >= maxDiscount:
      break
    
    discount = calculateDiscount(promo, baseAmount)
    discount = min(discount, maxDiscount - totalDiscount)
    
    discounts.push(discount)
    totalDiscount += discount
  
  return discounts
```

**Conflict Resolution Rules**:
1. Higher priority promotions win
2. Non-stackable promotions exclude lower priority ones
3. Max discount cap prevents over-discounting

### 3. Recommendation Engine

**Time Complexity**: O(n × m) where n = items, m = scoring factors

**Scoring Formula**:
```
Final Score = Σ(weight_i × normalized_score_i)

Weights:
- Usage Fit: 30%
- Price Value: 20%
- Popularity: 15%
- Compatibility: 20%
- Recency: 15%
```

### 4. Search Index

**Time Complexity**: O(m × log n) for search

**Relevance Scoring (TF-IDF inspired)**:
```
Score = Σ(term_frequency × field_weight × popularity_boost)

Field Weights:
- Name: 3.0
- Description: 1.0
- Features: 1.5
```

---

## Security

### Authentication
- JWT-based authentication with refresh tokens
- Password hashing with bcrypt (10 rounds)
- Token expiration: 24 hours (access), 7 days (refresh)

### Authorization (RBAC)
| Role | Permissions |
|------|-------------|
| Admin | Full access |
| Manager | Users, plans, orders (read/update) |
| User | Own data only |
| Support | Read access for support |

### Rate Limiting
- Token bucket algorithm
- Default: 100 requests/minute
- Auth endpoints: 10 requests/minute
- Webhooks: 100 requests/minute

### Webhook Security
- Stripe signature verification
- HMAC-SHA256 validation
- Timestamp validation

### Data Protection
- Input sanitization
- SQL injection prevention (parameterized queries)
- XSS protection (Helmet.js)
- CORS configuration

---

## Testing

### Unit Tests
```bash
cd api
npm test
```

### Test Coverage
- PricingEngine: Volume discounts, annual discounts, proration
- PromotionEngine: Eligibility, conflict resolution, max discount caps
- RecommendationEngine: Scoring algorithm, confidence calculation
- SearchIndex: Indexing, search, filtering, pagination

### Running Tests
```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run in watch mode
npm run test:watch
```

---

## Deployment

### Environment Variables
```bash
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/saas_db

# JWT
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=24h

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Frontend
FRONTEND_URL=http://localhost:5173
```

### Docker Deployment
```bash
# Build and run
docker-compose up -d

# Migrations
docker-compose exec api npm run migrate
```

---

## Performance Considerations

### Database
- Indexes on frequently queried columns
- Connection pooling (PgBouncer)
- Read replicas for scaling

### Caching
- Redis for session storage
- Cache pricing calculations
- Cache search results

### API
- Pagination for list endpoints
- Rate limiting
- Compression (gzip)

---

## Future Enhancements

1. **Multi-tenancy**: Support for multiple organizations
2. **Usage-based billing**: Metered pricing for API calls, storage
3. **Advanced analytics**: Cohort analysis, churn prediction
4. **A/B testing**: Test different pricing strategies
5. **Internationalization**: Multi-currency, multi-language
6. **Mobile app**: React Native companion app

---

## Contributing

1. Fork the repository
2. Create a feature branch
3. Write tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

---

## License

MIT License - See LICENSE file for details
