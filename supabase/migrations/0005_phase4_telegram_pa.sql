-- ============================================================================
-- MTC AI Marketing Hub — Phase 4 Incremental Migration (0005_phase4_telegram_pa.sql)
-- Safe & Additive: Does NOT reset or drop any existing Supabase data.
-- ============================================================================

-- 1. Telegram Outbound Notification Queue (Idempotent & Deduplicated)
CREATE TABLE IF NOT EXISTS public.telegram_outbound_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT UNIQUE NOT NULL,
  bot_id UUID REFERENCES public.telegram_pa_bots(id) ON DELETE SET NULL,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  telegram_chat_id TEXT NOT NULL,
  notification_type TEXT NOT NULL CHECK (
    notification_type IN (
      'morning_approval', 'evening_approval',
      'publish_success', 'publish_failure',
      'pending_approval_reminder', 'low_credit',
      'subscription_expiry', 'social_disconnected',
      'daily_summary', 'weekly_summary', 'monthly_summary',
      'pa_reply'
    )
  ),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  adapter_mode TEXT NOT NULL DEFAULT 'mock_adapter'
    CHECK (adapter_mode IN ('mock_adapter', 'live_api')),
  state TEXT NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued', 'leased', 'sent', 'failed', 'dead_letter')),
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 3,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tg_outbound_poll
  ON public.telegram_outbound_queue (state, next_attempt_at);

ALTER TABLE public.telegram_outbound_queue ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tg_outbound_owner_read" ON public.telegram_outbound_queue;
CREATE POLICY "tg_outbound_owner_read" ON public.telegram_outbound_queue FOR SELECT
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "tg_outbound_admin_all" ON public.telegram_outbound_queue;
CREATE POLICY "tg_outbound_admin_all" ON public.telegram_outbound_queue FOR ALL
  USING (public.is_verified_super_admin())
  WITH CHECK (public.is_verified_super_admin());

-- 2. Telegram Bot Error Logs (Super Admin Monitoring)
CREATE TABLE IF NOT EXISTS public.telegram_bot_error_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id UUID REFERENCES public.telegram_pa_bots(id) ON DELETE SET NULL,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  error_code TEXT NOT NULL,
  error_message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tg_bot_errors_created
  ON public.telegram_bot_error_logs (created_at DESC);

ALTER TABLE public.telegram_bot_error_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tg_bot_errors_admin_only" ON public.telegram_bot_error_logs;
CREATE POLICY "tg_bot_errors_admin_only" ON public.telegram_bot_error_logs FOR ALL
  USING (public.is_verified_super_admin())
  WITH CHECK (public.is_verified_super_admin());

-- 3. Owner RLS Policies for Telegram Account Linking & Brand Switching
DROP POLICY IF EXISTS "telegram_links_owner_manage" ON public.telegram_links;
CREATE POLICY "telegram_links_owner_manage" ON public.telegram_links FOR ALL
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "telegram_link_tokens_owner_manage" ON public.telegram_link_tokens;
CREATE POLICY "telegram_link_tokens_owner_manage" ON public.telegram_link_tokens FOR ALL
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- 4. Track Webhook Status & Reassignment Flag on Bot Pool & Links
ALTER TABLE public.telegram_pa_bots
  ADD COLUMN IF NOT EXISTS webhook_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (webhook_status IN ('pending', 'registered', 'error'));

ALTER TABLE public.telegram_links
  ADD COLUMN IF NOT EXISTS relink_required BOOLEAN NOT NULL DEFAULT FALSE;

-- 5. Atomic Bot Pool Allocation (Prevents capacity race conditions; default 100/bot)
CREATE OR REPLACE FUNCTION public.allocate_telegram_pa_bot()
RETURNS TABLE(bot_id UUID, bot_code TEXT, username TEXT, assigned_count INT, target_capacity INT)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH candidate AS (
    SELECT b.id
    FROM public.telegram_pa_bots b
    WHERE b.status = 'active'
      AND b.assigned_count < b.target_capacity
    ORDER BY b.assigned_count ASC, b.created_at ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.telegram_pa_bots b
  SET assigned_count = b.assigned_count + 1,
      updated_at = NOW()
  FROM candidate
  WHERE b.id = candidate.id
  RETURNING b.id, b.bot_code, b.username, b.assigned_count, b.target_capacity;
END;
$$;
