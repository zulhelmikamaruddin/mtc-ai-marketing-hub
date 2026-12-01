-- ============================================================================
-- MTC AI Marketing Hub — Phase 3 Incremental Migration (0004_phase3_publishing.sql)
-- Safe & Additive: Does NOT reset or drop any existing Supabase data.
-- ============================================================================

-- 1. Distinguish mock vs live publishing mode & manual completion on publish_jobs
ALTER TABLE public.publish_jobs
  ADD COLUMN IF NOT EXISTS adapter_mode TEXT NOT NULL DEFAULT 'mock_adapter'
    CHECK (adapter_mode IN ('mock_adapter', 'live_api'));

ALTER TABLE public.publish_jobs
  ADD COLUMN IF NOT EXISTS manual_completed_at TIMESTAMPTZ;

-- 2. Social API Error Logs (for Super Admin API Health & Error Monitoring)
CREATE TABLE IF NOT EXISTS public.social_api_error_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  social_account_id UUID REFERENCES public.social_accounts(id) ON DELETE SET NULL,
  publish_job_id UUID REFERENCES public.publish_jobs(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  error_code TEXT NOT NULL,
  error_message TEXT NOT NULL,
  is_transient BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_api_errors_created
  ON public.social_api_error_logs (created_at DESC);

ALTER TABLE public.social_api_error_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "social_api_errors_admin_only" ON public.social_api_error_logs;
CREATE POLICY "social_api_errors_admin_only" ON public.social_api_error_logs FOR ALL
  USING (public.is_verified_super_admin())
  WITH CHECK (public.is_verified_super_admin());

-- 3. Allow Workspace Owners to manage their own social_accounts & publish_jobs under RLS
DROP POLICY IF EXISTS "social_accounts_owner_manage" ON public.social_accounts;
CREATE POLICY "social_accounts_owner_manage" ON public.social_accounts FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

DROP POLICY IF EXISTS "publish_jobs_owner_manage" ON public.publish_jobs;
CREATE POLICY "publish_jobs_owner_manage" ON public.publish_jobs FOR ALL
  USING (public.is_workspace_owner(workspace_id))
  WITH CHECK (public.is_workspace_owner(workspace_id));

-- 4. Atomic Due Publish Job Claiming with Worker Lease & Emergency Pause Guard
CREATE OR REPLACE FUNCTION public.claim_due_publish_jobs(
  p_limit INT DEFAULT 10,
  p_lease_seconds INT DEFAULT 120
)
RETURNS TABLE(
  job_id UUID,
  workspace_id UUID,
  revision_id UUID,
  approval_id UUID,
  destination_id UUID,
  idempotency_key TEXT,
  attempts INT,
  max_attempts INT,
  scheduled_at_utc TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_global_paused BOOLEAN := FALSE;
BEGIN
  -- Respect Global Emergency Pause persisted in system_settings
  SELECT COALESCE((value ->> 'enabled')::BOOLEAN, FALSE)
  INTO v_global_paused
  FROM public.system_settings
  WHERE key = 'emergency_global_pause';

  IF v_global_paused THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH eligible AS (
    SELECT pj.id
    FROM public.publish_jobs pj
    JOIN public.workspaces w ON w.id = pj.workspace_id
    JOIN public.content_revisions cr ON cr.id = pj.revision_id
    JOIN public.approvals ap ON ap.id = pj.approval_id
    JOIN public.social_accounts sa ON sa.id = pj.destination_id
    WHERE (
        pj.state = 'queued'
        OR (pj.state = 'leased' AND pj.lease_until < NOW())
      )
      AND pj.next_attempt_at <= NOW()
      AND pj.scheduled_at_utc <= NOW()
      AND pj.attempts < pj.max_attempts
      AND w.lifecycle_status = 'active'
      AND cr.status IN ('APPROVED', 'SCHEDULED')
      AND ap.decision = 'approved'
      AND ap.revision_hash = cr.content_hash
      AND sa.status IN ('connected', 'expiring')
    ORDER BY pj.scheduled_at_utc ASC
    LIMIT p_limit
    FOR UPDATE OF pj SKIP LOCKED
  )
  UPDATE public.publish_jobs pj
  SET state = 'leased',
      lease_until = NOW() + make_interval(secs => p_lease_seconds),
      attempts = pj.attempts + 1,
      updated_at = NOW()
  FROM eligible
  WHERE pj.id = eligible.id
  RETURNING
    pj.id,
    pj.workspace_id,
    pj.revision_id,
    pj.approval_id,
    pj.destination_id,
    pj.idempotency_key,
    pj.attempts,
    pj.max_attempts,
    pj.scheduled_at_utc;
END;
$$;
