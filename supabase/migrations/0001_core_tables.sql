-- ============================================================================
-- MTC AI Marketing Hub — Phase 1 Core Schema Migration (0001_core_tables.sql)
-- Baseline: Master PRD V4.0 + Confirmed Owner Decisions (1 Dec 2026)
-- All timestamps stored as TIMESTAMPTZ (UTC).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (Customer Workspace Owners — Single-Owner Model, No Team/Access)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  account_status TEXT NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('active', 'suspended')),
  last_active_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. ADMIN USERS (Separate Privileged Super Admin Identity + Mandatory MFA)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'super_admin'
    CHECK (role IN ('super_admin', 'support')),
  mfa_enforced BOOLEAN NOT NULL DEFAULT TRUE CHECK (mfa_enforced = TRUE),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. VERSIONED SUBSCRIPTION PLANS (Starter RM49, Business RM99, Agency RM299)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plan_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_code TEXT NOT NULL CHECK (plan_code IN ('starter', 'business', 'agency')),
  version INT NOT NULL DEFAULT 1,
  display_name TEXT NOT NULL,
  price_myr NUMERIC(10, 2) NOT NULL CHECK (price_myr >= 0),
  social_limit INT NOT NULL CHECK (social_limit > 0),
  content_limit INT NOT NULL CHECK (content_limit > 0),
  image_limit INT NOT NULL CHECK (image_limit > 0),
  ai_staff_count INT NOT NULL CHECK (ai_staff_count IN (2, 6)),
  included_ai_roles TEXT[] NOT NULL,
  master_image_included BOOLEAN NOT NULL DEFAULT TRUE,
  deterministic_resize_included BOOLEAN NOT NULL DEFAULT TRUE,
  mandatory_compliance_included BOOLEAN NOT NULL DEFAULT TRUE,
  chat_credits_limit INT NOT NULL CHECK (chat_credits_limit >= 0),
  multi_brand BOOLEAN NOT NULL DEFAULT FALSE,
  advanced_analytics BOOLEAN NOT NULL DEFAULT FALSE,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (plan_code, version)
);

-- ----------------------------------------------------------------------------
-- 4. SUBSCRIPTIONS (Single Source of Truth for Server-Side Entitlements)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_version_id UUID NOT NULL REFERENCES public.plan_versions(id),
  status TEXT NOT NULL DEFAULT 'trial'
    CHECK (status IN ('trial', 'active', 'past_due', 'cancelled', 'expired')),
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_period_end TIMESTAMPTZ NOT NULL,
  provider_name TEXT,
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id)
);

-- ----------------------------------------------------------------------------
-- 5. ATOMIC CREDIT & QUOTA LEDGER (Append-Only, Non-Negative Balance Guard)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.credit_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id UUID,
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  credit_type TEXT NOT NULL CHECK (credit_type IN ('chat', 'content', 'image')),
  entry_type TEXT NOT NULL CHECK (
    entry_type IN (
      'cycle_grant', 'reservation', 'settlement', 'refund',
      'admin_add', 'admin_deduct', 'topup'
    )
  ),
  delta INT NOT NULL,
  balance_after INT NOT NULL CHECK (balance_after >= 0),
  request_id TEXT UNIQUE NOT NULL,
  reason TEXT NOT NULL,
  actor_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_credit_ledger_owner_type
  ON public.credit_ledger (owner_id, credit_type, created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. WORKSPACES (Multi-Tenant Isolation Root; Separate Lifecycle vs Automation)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_code TEXT UNIQUE NOT NULL,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT '',
  lifecycle_status TEXT NOT NULL DEFAULT 'active'
    CHECK (lifecycle_status IN ('active', 'suspended')),
  automation_status TEXT NOT NULL DEFAULT 'active'
    CHECK (automation_status IN ('active', 'paused', 'issue')),
  daily_gen_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  morning_time_myt TEXT NOT NULL DEFAULT '09:00',
  evening_time_myt TEXT NOT NULL DEFAULT '20:00',
  daily_master_count INT NOT NULL DEFAULT 2 CHECK (daily_master_count BETWEEN 0 AND 10),
  daily_image_count INT NOT NULL DEFAULT 2 CHECK (daily_image_count BETWEEN 0 AND 10),
  owner_approval_required BOOLEAN NOT NULL DEFAULT TRUE CHECK (owner_approval_required = TRUE),
  last_activity_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workspaces_owner ON public.workspaces (owner_id);

-- ----------------------------------------------------------------------------
-- 7. BRAND INTELLIGENCE PROFILE VERSIONS (14 Required Units: 3+1+2+3+5)
--    New customer workspaces ALWAYS start blank (completeness_units = 0).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.brand_profile_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  version INT NOT NULL DEFAULT 1,
  -- Section 1: Business Identity (3 required)
  brand_name TEXT NOT NULL DEFAULT '',
  niche TEXT NOT NULL DEFAULT '',
  business_description TEXT NOT NULL DEFAULT '',
  website_url TEXT DEFAULT '',
  landing_page_url TEXT DEFAULT '',
  -- Section 3: Audience & Goals (2 required)
  target_audience TEXT NOT NULL DEFAULT '',
  primary_objective TEXT NOT NULL DEFAULT '',
  pain_points TEXT DEFAULT '',
  interests TEXT DEFAULT '',
  target_location TEXT DEFAULT '',
  -- Section 4: Content & Brand Style (3 required)
  language TEXT NOT NULL DEFAULT '',
  custom_language TEXT DEFAULT '',
  tone TEXT NOT NULL DEFAULT '',
  custom_tone TEXT DEFAULT '',
  preferred_cta TEXT NOT NULL DEFAULT '',
  logo_storage_key TEXT DEFAULT '',
  primary_color TEXT DEFAULT '#36E6B2',
  secondary_color TEXT DEFAULT '#8B5CF6',
  visual_style TEXT DEFAULT '',
  example_content TEXT DEFAULT '',
  whatsapp_link TEXT DEFAULT '',
  telegram_link TEXT DEFAULT '',
  other_cta_links TEXT DEFAULT '',
  -- Section 5: Guardrails & Restrictions (5 required)
  prohibited_claims TEXT NOT NULL DEFAULT '',
  restricted_words TEXT NOT NULL DEFAULT '',
  topics_to_avoid TEXT NOT NULL DEFAULT '',
  industry_compliance TEXT NOT NULL DEFAULT '',
  ai_additional_instructions TEXT NOT NULL DEFAULT '',
  -- Computed & Versioning
  completeness_units INT NOT NULL DEFAULT 0 CHECK (completeness_units BETWEEN 0 AND 14),
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, version)
);

CREATE INDEX IF NOT EXISTS idx_brand_profile_current
  ON public.brand_profile_versions (workspace_id) WHERE is_current = TRUE;

-- ----------------------------------------------------------------------------
-- 8. PRODUCTS / SERVICES (Section 2: Min 1 complete item = 1 required unit)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  usp TEXT NOT NULL,
  price_display TEXT DEFAULT '',
  promo_offer TEXT DEFAULT '',
  product_url TEXT DEFAULT '',
  image_storage_key TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_workspace ON public.products (workspace_id);

-- ----------------------------------------------------------------------------
-- 9. CONTENT PILLARS & SYSTEM GUARDRAILS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.content_pillars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.guardrail_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT NOT NULL CHECK (scope IN ('system', 'workspace')),
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  rule_code TEXT NOT NULL,
  description TEXT NOT NULL,
  is_locked BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 10. SYSTEM SETTINGS & IMMUTABLE SUPER ADMIN AUDIT LOGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES public.admin_users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_admin_id UUID NOT NULL REFERENCES public.admin_users(id),
  request_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  before_state JSONB,
  after_state JSONB,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created
  ON public.admin_audit_logs (created_at DESC);
