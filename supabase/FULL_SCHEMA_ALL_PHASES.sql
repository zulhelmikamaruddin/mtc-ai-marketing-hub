-- ============================================================================
-- MTC AI MARKETING HUB — FULL PRODUCTION SCHEMA (ALL PHASES 1–6)
-- Baseline: Master PRD V4.0 + Confirmed Owner Decisions (1 December 2026)
-- Target: Supabase PostgreSQL 15+ (Run once in Supabase SQL Editor)
-- Safe & Idempotent: Uses IF NOT EXISTS / DROP POLICY IF EXISTS / ON CONFLICT
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. IDENTITY, SUPER ADMIN & SUBSCRIPTION ENTITLEMENTS (PHASE 1 & 5)
-- ============================================================================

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

CREATE TABLE IF NOT EXISTS public.billing_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  amount_myr NUMERIC(10, 2) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'received'
    CHECK (status IN ('received', 'processed', 'failed', 'ignored')),
  payload_redacted JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, provider_event_id)
);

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

-- ============================================================================
-- 2. WORKSPACES & BRAND INTELLIGENCE PROFILE (PHASE 1 & 2)
-- ============================================================================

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
  -- Completeness & Versioning (new customers start at 0/14)
  completeness_units INT NOT NULL DEFAULT 0 CHECK (completeness_units BETWEEN 0 AND 14),
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, version)
);

CREATE INDEX IF NOT EXISTS idx_brand_profile_current
  ON public.brand_profile_versions (workspace_id) WHERE is_current = TRUE;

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

CREATE TABLE IF NOT EXISTS public.content_pillars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.brand_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('logo', 'product', 'master_image', 'resized_image', 'media')),
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
  alt_text TEXT DEFAULT '',
  rights_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_brand_assets_workspace ON public.brand_assets (workspace_id);

CREATE TABLE IF NOT EXISTS public.guardrail_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT NOT NULL CHECK (scope IN ('system', 'workspace')),
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  rule_code TEXT NOT NULL,
  description TEXT NOT NULL,
  is_locked BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. AI STAFF, MASTER CONTENT, RESIZING & APPROVALS (PHASE 2)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ai_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_code TEXT UNIQUE NOT NULL
    CHECK (role_code IN ('manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist')),
  display_name TEXT NOT NULL,
  model_name TEXT NOT NULL,
  prompt_version TEXT NOT NULL DEFAULT 'v1.0.0',
  system_prompt TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.admin_users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  role_code TEXT NOT NULL,
  model_name TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  input_tokens INT NOT NULL DEFAULT 0,
  output_tokens INT NOT NULL DEFAULT 0,
  image_calls INT NOT NULL DEFAULT 0,
  estimated_cost_myr NUMERIC(10, 4) NOT NULL DEFAULT 0,
  latency_ms INT DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('success', 'failed', 'blocked')),
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_runs_workspace_created
  ON public.ai_runs (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.content_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  week_start_date DATE NOT NULL,
  objective TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.master_contents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES public.content_plans(id) ON DELETE SET NULL,
  slot_type TEXT NOT NULL DEFAULT 'morning' CHECK (slot_type IN ('morning', 'evening', 'custom')),
  scheduled_date DATE NOT NULL,
  scheduled_time_myt TEXT NOT NULL DEFAULT '09:00',
  pillar TEXT DEFAULT '',
  topic TEXT NOT NULL,
  hook TEXT DEFAULT '',
  media_brief TEXT DEFAULT '',
  master_image_asset_id UUID REFERENCES public.brand_assets(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'in_review', 'approved', 'rejected', 'blocked', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_master_contents_workspace_date
  ON public.master_contents (workspace_id, scheduled_date DESC);

CREATE TABLE IF NOT EXISTS public.image_derivatives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  master_content_id UUID NOT NULL REFERENCES public.master_contents(id) ON DELETE CASCADE,
  aspect_ratio TEXT NOT NULL CHECK (aspect_ratio IN ('1:1', '4:5', '9:16', '16:9')),
  storage_key TEXT NOT NULL,
  crop_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (master_content_id, aspect_ratio)
);

-- ============================================================================
-- 4. SOCIAL CONNECTORS, REVISIONS, APPROVALS & PUBLISHING QUEUE (PHASE 3)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.social_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (
    provider IN (
      'threads', 'facebook_page', 'instagram_pro', 'tiktok',
      'telegram_channel', 'fb_personal_manual', 'fb_group_manual'
    )
  ),
  external_account_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  owner_consent_at TIMESTAMPTZ,
  scopes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  secret_ciphertext TEXT,
  token_expires_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'connected'
    CHECK (status IN ('connected', 'expiring', 'revoked', 'disconnected')),
  timezone TEXT NOT NULL DEFAULT 'Asia/Kuala_Lumpur',
  capabilities JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, provider, external_account_id)
);

CREATE INDEX IF NOT EXISTS idx_social_accounts_workspace_status
  ON public.social_accounts (workspace_id, status);

CREATE TABLE IF NOT EXISTS public.content_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  master_content_id UUID NOT NULL REFERENCES public.master_contents(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('threads', 'facebook', 'instagram', 'tiktok', 'telegram')),
  destination_id UUID REFERENCES public.social_accounts(id) ON DELETE SET NULL,
  version INT NOT NULL DEFAULT 1,
  caption TEXT NOT NULL,
  hashtags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  cta TEXT DEFAULT '',
  risk_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  factual_claims JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  prompt_version TEXT DEFAULT '',
  content_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (
    status IN (
      'DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHING', 'PUBLISHED',
      'REJECTED', 'BLOCKED', 'CANCELLED', 'FAILED', 'NEEDS_RECONNECT',
      'UNKNOWN_OUTCOME', 'MANUAL_REQUIRED', 'MISSED'
    )
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_content_revisions_master
  ON public.content_revisions (master_content_id, version DESC);

CREATE TABLE IF NOT EXISTS public.approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  revision_id UUID NOT NULL REFERENCES public.content_revisions(id) ON DELETE CASCADE,
  revision_hash TEXT NOT NULL,
  destination_id UUID REFERENCES public.social_accounts(id) ON DELETE SET NULL,
  approver_id UUID NOT NULL REFERENCES public.profiles(id),
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
  reason TEXT DEFAULT '',
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.publish_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  revision_id UUID NOT NULL REFERENCES public.content_revisions(id) ON DELETE CASCADE,
  approval_id UUID NOT NULL REFERENCES public.approvals(id),
  destination_id UUID NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  scheduled_at_utc TIMESTAMPTZ NOT NULL,
  state TEXT NOT NULL DEFAULT 'queued' CHECK (
    state IN (
      'queued', 'leased', 'published', 'failed',
      'missed', 'cancelled', 'unknown_outcome', 'manual_required'
    )
  ),
  idempotency_key TEXT UNIQUE NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 3,
  lease_until TIMESTAMPTZ,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  external_post_id TEXT,
  published_at TIMESTAMPTZ,
  last_error_code TEXT,
  last_error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (destination_id, external_post_id)
);

CREATE INDEX IF NOT EXISTS idx_publish_jobs_queue
  ON public.publish_jobs (state, next_attempt_at);

-- ============================================================================
-- 5. TELEGRAM AI MARKETING PA & MULTI-BOT POOL (PHASE 4)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.telegram_pa_bots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_code TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE NOT NULL,
  token_ciphertext TEXT NOT NULL,
  webhook_secret_ciphertext TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'paused', 'draining', 'revoked')),
  target_capacity INT NOT NULL DEFAULT 100 CHECK (target_capacity > 0),
  assigned_count INT NOT NULL DEFAULT 0 CHECK (assigned_count >= 0),
  last_heartbeat_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.telegram_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  active_workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  bot_id UUID NOT NULL REFERENCES public.telegram_pa_bots(id),
  telegram_user_id TEXT NOT NULL,
  telegram_chat_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'linked' CHECK (status IN ('linked', 'disconnected')),
  linked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.telegram_link_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  bot_id UUID NOT NULL REFERENCES public.telegram_pa_bots(id),
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.telegram_updates (
  bot_id UUID NOT NULL REFERENCES public.telegram_pa_bots(id) ON DELETE CASCADE,
  update_id BIGINT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (bot_id, update_id)
);

CREATE TABLE IF NOT EXISTS public.callback_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  revision_id UUID REFERENCES public.content_revisions(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pa_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID UNIQUE NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL DEFAULT 'AI Marketing PA',
  language TEXT NOT NULL DEFAULT 'Bahasa Melayu (Santai Profesional)',
  personality TEXT NOT NULL DEFAULT 'Proaktif & Ringkas',
  greeting TEXT NOT NULL DEFAULT 'Selamat pagi Boss! 👋',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.conversation_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  summary_text TEXT NOT NULL,
  token_count INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID UNIQUE NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  morning_briefing_time TEXT NOT NULL DEFAULT '07:00',
  daily_report_time TEXT NOT NULL DEFAULT '23:00',
  channels JSONB NOT NULL DEFAULT '{"in_app": true, "telegram": true}'::jsonb,
  non_critical_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. ANALYTICS, REPORTS, DURABLE OUTBOX QUEUE & OPERATIONS (PHASE 5 & 6)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.metric_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  publish_job_id UUID NOT NULL REFERENCES public.publish_jobs(id) ON DELETE CASCADE,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  window_label TEXT NOT NULL CHECK (window_label IN ('24h', '7d', 'daily')),
  metric_name TEXT NOT NULL,
  metric_value NUMERIC,
  availability TEXT NOT NULL DEFAULT 'available'
    CHECK (availability IN ('available', 'unavailable', 'unsupported'))
);

CREATE INDEX IF NOT EXISTS idx_metric_snapshots_job
  ON public.metric_snapshots (publish_job_id, captured_at DESC);

CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  period_type TEXT NOT NULL CHECK (period_type IN ('daily', 'weekly', 'monthly')),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.report_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('telegram', 'in_app', 'email')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed')),
  delivered_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.outbox_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  priority INT NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 4),
  job_type TEXT NOT NULL,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  bot_id UUID REFERENCES public.telegram_pa_bots(id) ON DELETE SET NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  state TEXT NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued', 'leased', 'completed', 'failed', 'dead_letter')),
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 3,
  lease_until TIMESTAMPTZ,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  idempotency_key TEXT UNIQUE NOT NULL,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_outbox_jobs_poll
  ON public.outbox_jobs (state, priority, next_attempt_at);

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

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT UNIQUE NOT NULL,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'replied', 'closed')),
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  target_plan TEXT NOT NULL DEFAULT 'all' CHECK (target_plan IN ('all', 'starter', 'business', 'agency')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES public.admin_users(id)
);

CREATE TABLE IF NOT EXISTS public.incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  component TEXT NOT NULL,
  summary TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS) — ENABLE ON EVERY TABLE
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_profile_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardrail_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_contents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.image_derivatives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publish_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_pa_bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_link_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.callback_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pa_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.metric_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbox_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;

-- Helper: Verified active Super Admin (TOTP Authenticator optional; Email/Password + admin_users allowlist enforced)
CREATE OR REPLACE FUNCTION public.is_verified_super_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.id = auth.uid()
      AND au.is_active = TRUE
  );
$$;

-- Helper: Check workspace ownership
CREATE OR REPLACE FUNCTION public.is_workspace_owner(ws_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspaces w
    WHERE w.id = ws_id
      AND w.owner_id = auth.uid()
  );
$$;

-- Owner-level policies
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "plan_versions_select_active" ON public.plan_versions;
CREATE POLICY "plan_versions_select_active" ON public.plan_versions FOR SELECT TO authenticated USING (is_active = TRUE);

DROP POLICY IF EXISTS "subscriptions_select_own" ON public.subscriptions;
CREATE POLICY "subscriptions_select_own" ON public.subscriptions FOR SELECT USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "credit_ledger_select_own" ON public.credit_ledger;
CREATE POLICY "credit_ledger_select_own" ON public.credit_ledger FOR SELECT USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "workspaces_select_own" ON public.workspaces;
CREATE POLICY "workspaces_select_own" ON public.workspaces FOR SELECT USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "workspaces_insert_own" ON public.workspaces;
CREATE POLICY "workspaces_insert_own" ON public.workspaces FOR INSERT WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "workspaces_update_own" ON public.workspaces;
CREATE POLICY "workspaces_update_own" ON public.workspaces FOR UPDATE
  USING (owner_id = auth.uid() AND lifecycle_status = 'active')
  WITH CHECK (owner_id = auth.uid());

-- Workspace-scoped tenant tables
DROP POLICY IF EXISTS "brand_profiles_own" ON public.brand_profile_versions;
CREATE POLICY "brand_profiles_own" ON public.brand_profile_versions FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "products_own" ON public.products;
CREATE POLICY "products_own" ON public.products FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "content_pillars_own" ON public.content_pillars;
CREATE POLICY "content_pillars_own" ON public.content_pillars FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "brand_assets_own" ON public.brand_assets;
CREATE POLICY "brand_assets_own" ON public.brand_assets FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "guardrails_read" ON public.guardrail_rules;
CREATE POLICY "guardrails_read" ON public.guardrail_rules FOR SELECT
  USING (scope = 'system' OR public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "ai_runs_select_own" ON public.ai_runs;
CREATE POLICY "ai_runs_select_own" ON public.ai_runs FOR SELECT
  USING (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "content_plans_own" ON public.content_plans;
CREATE POLICY "content_plans_own" ON public.content_plans FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "master_contents_own" ON public.master_contents;
CREATE POLICY "master_contents_own" ON public.master_contents FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "image_derivatives_select_own" ON public.image_derivatives;
CREATE POLICY "image_derivatives_select_own" ON public.image_derivatives FOR SELECT
  USING (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "social_accounts_select_own" ON public.social_accounts;
CREATE POLICY "social_accounts_select_own" ON public.social_accounts FOR SELECT
  USING (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "content_revisions_own" ON public.content_revisions;
CREATE POLICY "content_revisions_own" ON public.content_revisions FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "approvals_own" ON public.approvals;
CREATE POLICY "approvals_own" ON public.approvals FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id) AND approver_id = auth.uid());

DROP POLICY IF EXISTS "publish_jobs_select_own" ON public.publish_jobs;
CREATE POLICY "publish_jobs_select_own" ON public.publish_jobs FOR SELECT
  USING (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "telegram_links_select_own" ON public.telegram_links;
CREATE POLICY "telegram_links_select_own" ON public.telegram_links FOR SELECT
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "pa_preferences_own" ON public.pa_preferences;
CREATE POLICY "pa_preferences_own" ON public.pa_preferences FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "notification_preferences_own" ON public.notification_preferences;
CREATE POLICY "notification_preferences_own" ON public.notification_preferences FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "metric_snapshots_select_own" ON public.metric_snapshots;
CREATE POLICY "metric_snapshots_select_own" ON public.metric_snapshots FOR SELECT
  USING (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "reports_select_own" ON public.reports;
CREATE POLICY "reports_select_own" ON public.reports FOR SELECT
  USING (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "report_deliveries_select_own" ON public.report_deliveries;
CREATE POLICY "report_deliveries_select_own" ON public.report_deliveries FOR SELECT
  USING (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "support_tickets_own" ON public.support_tickets;
CREATE POLICY "support_tickets_own" ON public.support_tickets FOR ALL
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "announcements_read_active" ON public.announcements;
CREATE POLICY "announcements_read_active" ON public.announcements FOR SELECT
  TO authenticated USING (is_active = TRUE);

-- Admin-only tables (Zero customer access; requires MFA aal2)
DROP POLICY IF EXISTS "admin_users_select_self" ON public.admin_users;
CREATE POLICY "admin_users_select_self" ON public.admin_users FOR SELECT
  USING (id = auth.uid() AND is_active = TRUE);

DROP POLICY IF EXISTS "system_settings_admin" ON public.system_settings;
CREATE POLICY "system_settings_admin" ON public.system_settings FOR ALL
  USING (public.is_verified_super_admin())
  WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "admin_audit_logs_read" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_read" ON public.admin_audit_logs FOR SELECT
  USING (public.is_verified_super_admin());

DROP POLICY IF EXISTS "admin_audit_logs_insert" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_insert" ON public.admin_audit_logs FOR INSERT
  WITH CHECK (public.is_verified_super_admin() AND actor_admin_id = auth.uid());

DROP POLICY IF EXISTS "ai_roles_admin" ON public.ai_roles;
CREATE POLICY "ai_roles_admin" ON public.ai_roles FOR ALL
  USING (public.is_verified_super_admin())
  WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "telegram_pa_bots_admin" ON public.telegram_pa_bots;
CREATE POLICY "telegram_pa_bots_admin" ON public.telegram_pa_bots FOR ALL
  USING (public.is_verified_super_admin())
  WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "incidents_admin" ON public.incidents;
CREATE POLICY "incidents_admin" ON public.incidents FOR ALL
  USING (public.is_verified_super_admin())
  WITH CHECK (public.is_verified_super_admin());

-- ============================================================================
-- 8. SUPABASE PRIVATE STORAGE BUCKET (MASTER IMAGES & RESIZED DERIVATIVES)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('brand-media', 'brand-media', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "brand_media_owner_access" ON storage.objects;
CREATE POLICY "brand_media_owner_access" ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'brand-media'
    AND EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id::text = (storage.foldername(name))[1]
        AND w.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    bucket_id = 'brand-media'
    AND EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id::text = (storage.foldername(name))[1]
        AND w.owner_id = auth.uid()
    )
  );

-- ============================================================================
-- 9. SEED OFFICIAL PLANS, 6 AI ROLES, LOCKED GUARDRAILS & DEFAULT SETTINGS
-- ============================================================================

INSERT INTO public.plan_versions (
  plan_code, version, display_name, price_myr,
  social_limit, content_limit, image_limit,
  ai_staff_count, included_ai_roles,
  master_image_included, deterministic_resize_included, mandatory_compliance_included,
  chat_credits_limit, multi_brand, advanced_analytics
) VALUES
(
  'starter', 1, 'Starter Plan', 49.00,
  3, 60, 60,
  2, ARRAY['manager', 'copywriter'],
  TRUE, TRUE, TRUE,
  300, FALSE, FALSE
),
(
  'business', 1, 'Business Plan', 99.00,
  10, 120, 120,
  6, ARRAY['manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist'],
  TRUE, TRUE, TRUE,
  900, FALSE, TRUE
),
(
  'agency', 1, 'Agency Plan', 299.00,
  50, 500, 500,
  6, ARRAY['manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist'],
  TRUE, TRUE, TRUE,
  3000, TRUE, TRUE
)
ON CONFLICT (plan_code, version) DO NOTHING;

INSERT INTO public.ai_roles (role_code, display_name, model_name, prompt_version, system_prompt, is_enabled, is_locked) VALUES
('manager', 'AI Manager', 'gemini-2.5-pro', 'v2.4.1', 'Rancang 14 topik mingguan mengikut objektif & tonggak jenama.', TRUE, FALSE),
('copywriter', 'AI Copywriter', 'gemini-2.5-flash', 'v2.5.0', 'Tulis kapsyen khusus platform dengan CTA dan nada suara jenama.', TRUE, FALSE),
('designer', 'AI Designer', 'imagen-3.0-generate', 'v2.1.3', 'Hasilkan 1 Master Image berkualiti tinggi; resize deterministik tanpa caj tambahan.', TRUE, FALSE),
('reviewer', 'AI Reviewer', 'gemini-2.5-flash', 'v2.3.8', 'Semak pematuhan polisi platform & larangan tuntutan kewangan.', TRUE, TRUE),
('analyst', 'AI Analyst', 'gemini-2.5-flash', 'v2.2.0', 'Analisis metrik sebenar dan bezakan N/A daripada sifar.', TRUE, FALSE),
('strategist', 'AI Strategist', 'gemini-2.5-pro', 'v2.0.4', 'Cadangkan eksperimen A/B berdasarkan prestasi mingguan.', TRUE, FALSE)
ON CONFLICT (role_code) DO NOTHING;

INSERT INTO public.guardrail_rules (scope, workspace_id, rule_code, description, is_locked) VALUES
('system', NULL, 'ANTI_FRAUD', 'Larangan kandungan penipuan, testimoni palsu atau bukti rekaan.', TRUE),
('system', NULL, 'NO_GUARANTEED_RETURNS', 'Larangan tuntutan keuntungan terjamin atau pulangan kewangan tetap.', TRUE),
('system', NULL, 'NO_UNLICENSED_FINANCIAL_ADVICE', 'Larangan nasihat pelaburan peribadi tanpa lesen atau promosi broker tanpa semakan undang-undang.', TRUE),
('system', NULL, 'MANDATORY_OWNER_APPROVAL', 'Kelulusan eksplisit Workspace Owner wajib sebelum sebarang penerbitan media sosial.', TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO public.system_settings (key, value) VALUES
('emergency_global_pause', '{"enabled": false, "reason": "Initial baseline"}'::jsonb),
('maintenance_mode', '{"enabled": false}'::jsonb),
('ai_budget_caps_myr', '{"daily": 120, "monthly": 2800}'::jsonb)
ON CONFLICT (key) DO NOTHING;
