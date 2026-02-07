-- ============================================
-- SaaS E-Commerce Platform Database Schema
-- PostgreSQL
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- CORE TABLES
-- ============================================

-- Users Table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('admin', 'manager', 'user', 'support')),
    email_verified BOOLEAN DEFAULT FALSE,
    last_login_at TIMESTAMP,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);

-- Accounts Table (One per user, extends user data)
CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_name VARCHAR(255),
    billing_address JSONB,
    payment_methods JSONB DEFAULT '[]',
    default_payment_method_id VARCHAR(100),
    tax_exempt BOOLEAN DEFAULT FALSE,
    tax_id VARCHAR(50),
    currency VARCHAR(3) DEFAULT 'USD',
    timezone VARCHAR(50) DEFAULT 'UTC',
    stripe_customer_id VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_accounts_user_id ON accounts(user_id);
CREATE INDEX idx_accounts_stripe_customer ON accounts(stripe_customer_id);

-- ============================================
-- PRODUCT TABLES
-- ============================================

-- Subscription Plans Table
CREATE TABLE subscription_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    slug VARCHAR(100) UNIQUE NOT NULL,
    features JSONB DEFAULT '[]',
    base_price DECIMAL(10, 2) NOT NULL,
    billing_interval VARCHAR(20) DEFAULT 'monthly' CHECK (billing_interval IN ('monthly', 'quarterly', 'annual')),
    tier INTEGER DEFAULT 1,
    is_public BOOLEAN DEFAULT TRUE,
    max_users INTEGER,
    max_projects INTEGER,
    max_storage BIGINT, -- in MB
    trial_days INTEGER DEFAULT 14,
    setup_fee DECIMAL(10, 2) DEFAULT 0,
    stripe_price_id VARCHAR(100),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_plans_slug ON subscription_plans(slug);
CREATE INDEX idx_plans_public ON subscription_plans(is_public);
CREATE INDEX idx_plans_tier ON subscription_plans(tier);

-- Add-ons Table
CREATE TABLE add_ons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    slug VARCHAR(100) UNIQUE NOT NULL,
    type VARCHAR(20) DEFAULT 'feature' CHECK (type IN ('feature', 'usage', 'support', 'integration')),
    price DECIMAL(10, 2) NOT NULL,
    billing_interval VARCHAR(20) DEFAULT 'monthly' CHECK (billing_interval IN ('monthly', 'quarterly', 'annual')),
    unit_label VARCHAR(50),
    included_quantity INTEGER DEFAULT 0,
    max_quantity INTEGER,
    compatible_plans JSONB DEFAULT '[]',
    dependencies JSONB DEFAULT '[]',
    is_public BOOLEAN DEFAULT TRUE,
    stripe_price_id VARCHAR(100),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_addons_slug ON add_ons(slug);
CREATE INDEX idx_addons_public ON add_ons(is_public);
CREATE INDEX idx_addons_type ON add_ons(type);

-- Plan-AddOn Junction Table (for many-to-many compatibility)
CREATE TABLE plan_addon_compatibility (
    plan_id UUID REFERENCES subscription_plans(id) ON DELETE CASCADE,
    addon_id UUID REFERENCES add_ons(id) ON DELETE CASCADE,
    is_required BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (plan_id, addon_id)
);

-- ============================================
-- SUBSCRIPTION TABLES
-- ============================================

-- Subscriptions Table
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES subscription_plans(id),
    status VARCHAR(20) DEFAULT 'trialing' CHECK (status IN ('active', 'canceled', 'past_due', 'unpaid', 'trialing', 'paused')),
    current_period_start TIMESTAMP NOT NULL,
    current_period_end TIMESTAMP NOT NULL,
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    canceled_at TIMESTAMP,
    trial_start TIMESTAMP,
    trial_end TIMESTAMP,
    quantity INTEGER DEFAULT 1,
    stripe_subscription_id VARCHAR(100),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_subscriptions_account ON subscriptions(account_id);
CREATE INDEX idx_subscriptions_plan ON subscriptions(plan_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_stripe ON subscriptions(stripe_subscription_id);

-- Subscription Add-ons (junction table with extra fields)
CREATE TABLE subscription_addons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    addon_id UUID NOT NULL REFERENCES add_ons(id),
    quantity INTEGER DEFAULT 1,
    unit_price DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(subscription_id, addon_id)
);

CREATE INDEX idx_sub_addons_subscription ON subscription_addons(subscription_id);
CREATE INDEX idx_sub_addons_addon ON subscription_addons(addon_id);

-- ============================================
-- COMMERCE TABLES
-- ============================================

-- Carts Table
CREATE TABLE carts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    items JSONB DEFAULT '[]',
    coupon_code VARCHAR(50),
    promotion_ids JSONB DEFAULT '[]',
    expires_at TIMESTAMP NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '24 hours'),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_carts_account ON carts(account_id);
CREATE INDEX idx_carts_expires ON carts(expires_at);

-- Orders Table
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID NOT NULL REFERENCES accounts(id),
    cart_id UUID REFERENCES carts(id),
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'refunded', 'partially_refunded')),
    items JSONB NOT NULL DEFAULT '[]',
    subtotal DECIMAL(10, 2) NOT NULL,
    discount_amount DECIMAL(10, 2) DEFAULT 0,
    tax_amount DECIMAL(10, 2) DEFAULT 0,
    total DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    coupon_code VARCHAR(50),
    applied_promotions JSONB DEFAULT '[]',
    payment_intent_id VARCHAR(100),
    invoice_id UUID,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_orders_account ON orders(account_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_payment ON orders(payment_intent_id);
CREATE INDEX idx_orders_created ON orders(created_at);

-- Invoices Table
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID NOT NULL REFERENCES accounts(id),
    order_id UUID REFERENCES orders(id),
    stripe_invoice_id VARCHAR(100),
    invoice_number VARCHAR(100) UNIQUE NOT NULL,
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'paid', 'uncollectible', 'void')),
    subtotal DECIMAL(10, 2) NOT NULL,
    discount_amount DECIMAL(10, 2) DEFAULT 0,
    tax_amount DECIMAL(10, 2) DEFAULT 0,
    total DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    due_date TIMESTAMP NOT NULL,
    paid_at TIMESTAMP,
    pdf_url VARCHAR(500),
    line_items JSONB NOT NULL DEFAULT '[]',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_invoices_account ON invoices(account_id);
CREATE INDEX idx_invoices_order ON invoices(order_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_number ON invoices(invoice_number);

-- ============================================
-- PROMOTION TABLES
-- ============================================

-- Promotions Table
CREATE TABLE promotions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(50) UNIQUE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    type VARCHAR(20) NOT NULL CHECK (type IN ('percentage', 'fixed_amount', 'free_trial', 'bundle')),
    target VARCHAR(20) NOT NULL CHECK (target IN ('plan', 'addon', 'cart')),
    value DECIMAL(10, 2) NOT NULL,
    max_discount_amount DECIMAL(10, 2),
    min_purchase_amount DECIMAL(10, 2) DEFAULT 0,
    applies_to JSONB DEFAULT '[]',
    priority INTEGER DEFAULT 0,
    stackable BOOLEAN DEFAULT FALSE,
    usage_limit INTEGER,
    usage_count INTEGER DEFAULT 0,
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP,
    requires_coupon BOOLEAN DEFAULT TRUE,
    new_customers_only BOOLEAN DEFAULT FALSE,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_promotions_code ON promotions(code);
CREATE INDEX idx_promotions_active ON promotions(start_date, end_date) WHERE (end_date IS NULL OR end_date > CURRENT_TIMESTAMP);
CREATE INDEX idx_promotions_priority ON promotions(priority DESC);

-- Coupons Table
CREATE TABLE coupons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(50) UNIQUE NOT NULL,
    promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
    max_uses INTEGER,
    usage_count INTEGER DEFAULT 0,
    expires_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_coupons_code ON coupons(code);
CREATE INDEX idx_coupons_promotion ON coupons(promotion_id);

-- ============================================
-- ANALYTICS TABLES
-- ============================================

-- Analytics Events Table
CREATE TABLE analytics_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type VARCHAR(100) NOT NULL,
    account_id UUID REFERENCES accounts(id),
    user_id UUID REFERENCES users(id),
    session_id VARCHAR(100),
    properties JSONB DEFAULT '{}',
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_analytics_type ON analytics_events(event_type);
CREATE INDEX idx_analytics_account ON analytics_events(account_id);
CREATE INDEX idx_analytics_timestamp ON analytics_events(timestamp);
CREATE INDEX idx_analytics_session ON analytics_events(session_id);

-- Usage Metrics Table (for recommendations)
CREATE TABLE usage_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    user_count INTEGER DEFAULT 0,
    project_count INTEGER DEFAULT 0,
    storage_used BIGINT DEFAULT 0, -- in MB
    api_calls BIGINT DEFAULT 0,
    last_activity_at TIMESTAMP,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_usage_account ON usage_metrics(account_id);
CREATE INDEX idx_usage_recorded ON usage_metrics(recorded_at);

-- Search Index Table (for full-text search)
CREATE TABLE search_index (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type VARCHAR(20) NOT NULL CHECK (entity_type IN ('plan', 'addon')),
    entity_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    search_vector TSVECTOR,
    price DECIMAL(10, 2),
    billing_interval VARCHAR(20),
    features JSONB DEFAULT '[]',
    popularity INTEGER DEFAULT 0,
    is_public BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(entity_type, entity_id)
);

CREATE INDEX idx_search_vector ON search_index USING GIN(search_vector);
CREATE INDEX idx_search_entity ON search_index(entity_type, entity_id);
CREATE INDEX idx_search_public ON search_index(is_public);

-- ============================================
-- RATE LIMITING TABLE
-- ============================================

CREATE TABLE rate_limit_entries (
    key VARCHAR(255) PRIMARY KEY,
    count INTEGER DEFAULT 0,
    window_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL '1 hour')
);

CREATE INDEX idx_rate_limit_expires ON rate_limit_entries(expires_at);

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

-- Update timestamp trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply update trigger to all tables with updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_accounts_updated_at BEFORE UPDATE ON accounts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_plans_updated_at BEFORE UPDATE ON subscription_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_addons_updated_at BEFORE UPDATE ON add_ons
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_carts_updated_at BEFORE UPDATE ON carts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_promotions_updated_at BEFORE UPDATE ON promotions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_coupons_updated_at BEFORE UPDATE ON coupons
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Search vector update function
CREATE OR REPLACE FUNCTION update_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := 
        setweight(to_tsvector('english', COALESCE(NEW.name, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(NEW.description, '')), 'B');
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_search_index_vector BEFORE INSERT OR UPDATE ON search_index
    FOR EACH ROW EXECUTE FUNCTION update_search_vector();

-- ============================================
-- SEED DATA
-- ============================================

-- Insert sample plans
INSERT INTO subscription_plans (name, description, slug, features, base_price, billing_interval, tier, max_users, max_projects, max_storage, trial_days) VALUES
('Starter', 'Perfect for small teams getting started', 'starter', '["5 users", "10 projects", "10GB storage", "Basic support"]', 29.00, 'monthly', 1, 5, 10, 10240, 14),
('Professional', 'For growing teams with advanced needs', 'professional', '["25 users", "Unlimited projects", "100GB storage", "Priority support", "API access"]', 99.00, 'monthly', 2, 25, NULL, 102400, 14),
('Enterprise', 'For large organizations with custom requirements', 'enterprise', '["Unlimited users", "Unlimited projects", "1TB storage", "24/7 support", "API access", "SSO", "Custom integrations"]', 299.00, 'monthly', 3, NULL, NULL, 1048576, 30);

-- Insert sample add-ons
INSERT INTO add_ons (name, description, slug, type, price, billing_interval, unit_label, max_quantity, compatible_plans) VALUES
('Additional Users', 'Add more users to your plan', 'additional-users', 'feature', 10.00, 'monthly', 'user', 100, '["starter", "professional"]'),
('Extra Storage', 'Expand your storage capacity', 'extra-storage', 'usage', 5.00, 'monthly', '10GB', 50, '["starter", "professional", "enterprise"]'),
('Premium Support', 'Get priority support with SLA', 'premium-support', 'support', 199.00, 'monthly', NULL, 1, '["professional", "enterprise"]'),
('API Rate Limit Increase', 'Higher API rate limits', 'api-boost', 'feature', 49.00, 'monthly', NULL, 1, '["professional", "enterprise"]');

-- Insert admin user (password: admin123 - hashed with bcrypt)
INSERT INTO users (email, password_hash, first_name, last_name, role, email_verified) VALUES
('admin@saasplatform.com', '$2b$10$YourHashedPasswordHere', 'Admin', 'User', 'admin', true);

-- ============================================
-- VIEWS
-- ============================================

-- Active subscriptions view
CREATE VIEW active_subscriptions AS
SELECT s.*, p.name as plan_name, p.base_price as plan_price
FROM subscriptions s
JOIN subscription_plans p ON s.plan_id = p.id
WHERE s.status IN ('active', 'trialing')
AND s.current_period_end > CURRENT_TIMESTAMP;

-- Revenue summary view
CREATE VIEW revenue_summary AS
SELECT 
    DATE_TRUNC('month', o.created_at) as month,
    COUNT(*) as order_count,
    SUM(o.subtotal) as total_subtotal,
    SUM(o.discount_amount) as total_discounts,
    SUM(o.tax_amount) as total_tax,
    SUM(o.total) as total_revenue
FROM orders o
WHERE o.status = 'completed'
GROUP BY DATE_TRUNC('month', o.created_at)
ORDER BY month DESC;
