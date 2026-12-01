-- ============================================================================
-- MTC AI MARKETING HUB — PHASE 5 INCREMENTAL MIGRATION
-- Scope: Subscription Lifecycle, Manual Payment Activation (RM0 Dev Cost),
--        Revenue & AI Cost Analytics, Customer Marketing Analytics,
--        Support & Announcements, and Super Admin 13-Module RLS & RPCs.
-- Safe & Non-Destructive: Additive only (IF NOT EXISTS / ON CONFLICT DO NOTHING)
-- ============================================================================

-- 1. Subscriptions lifecycle enhancements (idempotent monthly grants & scheduled downgrades)
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_credit_grant_period TEXT,
  ADD COLUMN IF NOT EXISTS pending_plan_version_id UUID REFERENCES public.plan_versions(id);

-- 2. Manual Payment Submissions (Zero-cost dev/staging workflow; NEVER auto-activates on upload)
CREATE TABLE IF NOT EXISTS public.manual_payment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  target_plan_version_id UUID NOT NULL REFERENCES public.plan_versions(id),
  action_type TEXT NOT NULL DEFAULT 'activation'
    CHECK (action_type IN ('activation', 'renewal', 'upgrade', 'downgrade')),
  amount_myr NUMERIC(10, 2) NOT NULL CHECK (amount_myr >= 0),
  payment_method TEXT NOT NULL DEFAULT 'bank_transfer'
    CHECK (payment_method IN ('bank_transfer', 'duitnow_qr', 'fpx_manual', 'other')),
  payment_reference TEXT NOT NULL,
  receipt_storage_key TEXT,
  customer_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'refunded')),
  reviewed_by UUID REFERENCES public.admin_users(id),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT NOT NULL DEFAULT '',
  activated_period_start TIMESTAMPTZ,
  activated_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (payment_reference)
);

CREATE INDEX IF NOT EXISTS idx_manual_payments_owner_status
  ON public.manual_payment_submissions (owner_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_manual_payments_status_created
  ON public.manual_payment_submissions (status, created_at DESC);

-- 3. Immutable Subscription History
CREATE TABLE IF NOT EXISTS public.subscription_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  previous_plan_version_id UUID REFERENCES public.plan_versions(id),
  new_plan_version_id UUID NOT NULL REFERENCES public.plan_versions(id),
  previous_status TEXT,
  new_status TEXT NOT NULL,
  change_type TEXT NOT NULL CHECK (
    change_type IN (
      'created', 'activated', 'renewed', 'upgraded', 'downgraded',
      'cancelled', 'expired', 'suspended', 'reactivated', 'admin_extended'
    )
  ),
  actor_id UUID,
  reason TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscription_history_owner
  ON public.subscription_history (owner_id, created_at DESC);

-- 4. AI Runs actual vs estimated cost tracking
ALTER TABLE public.ai_runs
  ADD COLUMN IF NOT EXISTS actual_cost_myr NUMERIC(10, 4),
  ADD COLUMN IF NOT EXISTS cost_basis TEXT NOT NULL DEFAULT 'estimated'
    CHECK (cost_basis IN ('actual', 'estimated', 'mock_zero')),
  ADD COLUMN IF NOT EXISTS plan_code TEXT;

-- 5. Infrastructure, Payment Fee & Provider Cost Ledger (Admin-only P&L)
CREATE TABLE IF NOT EXISTS public.cost_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period_month TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('ai_provider', 'infrastructure', 'payment_fee', 'other')),
  provider_name TEXT NOT NULL,
  cost_basis TEXT NOT NULL DEFAULT 'estimated' CHECK (cost_basis IN ('actual', 'estimated')),
  amount_myr NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (amount_myr >= 0),
  notes TEXT NOT NULL DEFAULT '',
  recorded_by UUID REFERENCES public.admin_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cost_ledger_period
  ON public.cost_ledger (period_month DESC, category);

-- 6. Support Tickets & Announcements enhancements
ALTER TABLE public.support_tickets
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('billing', 'technical', 'account', 'general'));

ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS announcement_type TEXT NOT NULL DEFAULT 'system'
    CHECK (announcement_type IN ('system', 'maintenance', 'feature', 'billing')),
  ADD COLUMN IF NOT EXISTS target_owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;

-- 7. Row Level Security on new tables
ALTER TABLE public.manual_payment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_ledger ENABLE ROW LEVEL SECURITY;

-- Customer RLS: Manual Payments (owner can view & submit pending only; cannot self-approve)
DROP POLICY IF EXISTS "manual_payments_select_own" ON public.manual_payment_submissions;
CREATE POLICY "manual_payments_select_own" ON public.manual_payment_submissions
  FOR SELECT USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "manual_payments_insert_own" ON public.manual_payment_submissions;
CREATE POLICY "manual_payments_insert_own" ON public.manual_payment_submissions
  FOR INSERT WITH CHECK (
    owner_id = auth.uid()
    AND status = 'pending'
    AND reviewed_by IS NULL
  );

-- Customer RLS: Subscription History (read-only own)
DROP POLICY IF EXISTS "subscription_history_select_own" ON public.subscription_history;
CREATE POLICY "subscription_history_select_own" ON public.subscription_history
  FOR SELECT USING (owner_id = auth.uid());

-- Customer RLS: Announcements (active broadcast OR targeted to self)
DROP POLICY IF EXISTS "announcements_read_active" ON public.announcements;
CREATE POLICY "announcements_read_active" ON public.announcements
  FOR SELECT TO authenticated
  USING (is_active = TRUE AND (target_owner_id IS NULL OR target_owner_id = auth.uid()));

-- Super Admin RLS: Full operational access across all 13 modules (requires verified admin_users)
DROP POLICY IF EXISTS "manual_payments_admin_all" ON public.manual_payment_submissions;
CREATE POLICY "manual_payments_admin_all" ON public.manual_payment_submissions
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "subscription_history_admin_all" ON public.subscription_history;
CREATE POLICY "subscription_history_admin_all" ON public.subscription_history
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "cost_ledger_admin_all" ON public.cost_ledger;
CREATE POLICY "cost_ledger_admin_all" ON public.cost_ledger
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "profiles_admin_all" ON public.profiles;
CREATE POLICY "profiles_admin_all" ON public.profiles
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "subscriptions_admin_all" ON public.subscriptions;
CREATE POLICY "subscriptions_admin_all" ON public.subscriptions
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "billing_events_admin_all" ON public.billing_events;
CREATE POLICY "billing_events_admin_all" ON public.billing_events
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "credit_ledger_admin_all" ON public.credit_ledger;
CREATE POLICY "credit_ledger_admin_all" ON public.credit_ledger
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "workspaces_admin_all" ON public.workspaces;
CREATE POLICY "workspaces_admin_all" ON public.workspaces
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "plan_versions_admin_all" ON public.plan_versions;
CREATE POLICY "plan_versions_admin_all" ON public.plan_versions
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "ai_runs_admin_select" ON public.ai_runs;
CREATE POLICY "ai_runs_admin_select" ON public.ai_runs
  FOR SELECT USING (public.is_verified_super_admin());

DROP POLICY IF EXISTS "support_tickets_admin_all" ON public.support_tickets;
CREATE POLICY "support_tickets_admin_all" ON public.support_tickets
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "announcements_admin_all" ON public.announcements;
CREATE POLICY "announcements_admin_all" ON public.announcements
  FOR ALL USING (public.is_verified_super_admin()) WITH CHECK (public.is_verified_super_admin());

DROP POLICY IF EXISTS "metric_snapshots_admin_select" ON public.metric_snapshots;
CREATE POLICY "metric_snapshots_admin_select" ON public.metric_snapshots
  FOR SELECT USING (public.is_verified_super_admin());

DROP POLICY IF EXISTS "reports_admin_select" ON public.reports;
CREATE POLICY "reports_admin_select" ON public.reports
  FOR SELECT USING (public.is_verified_super_admin());

-- 8. Private Storage Bucket for Payment Receipts (never public)
INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-receipts', 'payment-receipts', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "payment_receipts_owner_access" ON storage.objects;
CREATE POLICY "payment_receipts_owner_access" ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'payment-receipts'
    AND (
      auth.uid()::text = (storage.foldername(name))[1]
      OR public.is_verified_super_admin()
    )
  )
  WITH CHECK (
    bucket_id = 'payment-receipts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- 9. Atomic Idempotent Monthly Credit Grant RPC (prevents duplicate allocations & preserves existing credits)
CREATE OR REPLACE FUNCTION public.grant_monthly_credits_atomic(
  p_owner_id UUID,
  p_subscription_id UUID,
  p_period_key TEXT,
  p_content_credits INT,
  p_image_credits INT,
  p_chat_credits INT,
  p_actor_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT 'Monthly subscription cycle credit grant'
)
RETURNS TABLE (granted BOOLEAN, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sub RECORD;
  v_curr_content INT;
  v_curr_image INT;
  v_curr_chat INT;
BEGIN
  IF NOT public.is_verified_super_admin()
    OR (p_actor_id IS NOT NULL AND p_actor_id IS DISTINCT FROM auth.uid()) THEN
    RAISE EXCEPTION 'Verified Super Admin required' USING ERRCODE = '42501';
  END IF;

  IF p_period_key IS NULL OR p_period_key !~ '^[0-9]{4}-(0[1-9]|1[0-2])-[0-9a-f]{6}$'
    OR p_content_credits IS NULL OR p_content_credits < 0
    OR p_image_credits IS NULL OR p_image_credits < 0
    OR p_chat_credits IS NULL OR p_chat_credits < 0 THEN
    RAISE EXCEPTION 'Invalid credit grant parameters' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_sub
  FROM public.subscriptions
  WHERE id = p_subscription_id AND owner_id = p_owner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'Subscription not found';
    RETURN;
  END IF;

  IF v_sub.last_credit_grant_period = p_period_key THEN
    RETURN QUERY SELECT FALSE, 'Duplicate monthly credit grant blocked for period ' || p_period_key;
    RETURN;
  END IF;

  SELECT COALESCE(
    (SELECT balance_after FROM public.credit_ledger WHERE owner_id = p_owner_id AND credit_type = 'content' ORDER BY created_at DESC LIMIT 1), 0
  ) INTO v_curr_content;

  SELECT COALESCE(
    (SELECT balance_after FROM public.credit_ledger WHERE owner_id = p_owner_id AND credit_type = 'image' ORDER BY created_at DESC LIMIT 1), 0
  ) INTO v_curr_image;

  SELECT COALESCE(
    (SELECT balance_after FROM public.credit_ledger WHERE owner_id = p_owner_id AND credit_type = 'chat' ORDER BY created_at DESC LIMIT 1), 0
  ) INTO v_curr_chat;

  INSERT INTO public.credit_ledger (owner_id, subscription_id, credit_type, entry_type, delta, balance_after, request_id, reason, actor_id)
  VALUES
    (p_owner_id, p_subscription_id, 'content', 'cycle_grant', p_content_credits, v_curr_content + p_content_credits, 'cycle_grant:' || p_subscription_id || ':' || p_period_key || ':content', p_reason, auth.uid()),
    (p_owner_id, p_subscription_id, 'image', 'cycle_grant', p_image_credits, v_curr_image + p_image_credits, 'cycle_grant:' || p_subscription_id || ':' || p_period_key || ':image', p_reason, auth.uid()),
    (p_owner_id, p_subscription_id, 'chat', 'cycle_grant', p_chat_credits, v_curr_chat + p_chat_credits, 'cycle_grant:' || p_subscription_id || ':' || p_period_key || ':chat', p_reason, auth.uid())
  ON CONFLICT (request_id) DO NOTHING;

  UPDATE public.subscriptions
  SET last_credit_grant_period = p_period_key, updated_at = NOW()
  WHERE id = p_subscription_id;

  RETURN QUERY SELECT TRUE, 'Monthly credits granted for period ' || p_period_key;
END;
$$;

-- 10. Default Phase 5 System Settings (configurable by Super Admin)
INSERT INTO public.system_settings (key, value) VALUES
(
  'manual_payment_instructions',
  '{
    "bank_name": "Maybank Islamic (Akan ditetapkan oleh Super Admin)",
    "account_name": "MTC AI MARKETING HUB",
    "account_number": "Sila rujuk arahan rasmi Super Admin",
    "duitnow_enabled": true,
    "instructions_bm": "Buat pindahan mengikut jumlah pelan, masukkan nombor rujukan unik anda, dan muat naik resit (pilihan). Langganan hanya diaktifkan selepas pengesahan Super Admin.",
    "gateway_mode": "manual_only"
  }'::jsonb
),
(
  'ai_cost_alerts',
  '{
    "daily_cap_myr": 120,
    "monthly_cap_myr": 2800,
    "alert_threshold_pct": 80,
    "block_paid_image_ai": true,
    "dev_target_cost_myr": 0
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;
