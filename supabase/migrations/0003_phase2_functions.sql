-- ============================================================================
-- MTC AI Marketing Hub — Phase 2 Incremental Migration (0003_phase2_functions.sql)
-- Safe & Additive: Does NOT reset or drop any existing Supabase data.
-- ============================================================================

-- 1. Align admin_users MFA flag with Final Owner Decision (MFA NOT mandatory)
ALTER TABLE public.admin_users
  DROP CONSTRAINT IF EXISTS admin_users_mfa_enforced_check;

ALTER TABLE public.admin_users
  ALTER COLUMN mfa_enforced SET DEFAULT FALSE;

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

-- 2. Atomic Credit Ledger Reservation (Prevents negative balance & race conditions)
CREATE OR REPLACE FUNCTION public.reserve_credit_atomic(
  p_owner_id UUID,
  p_workspace_id UUID,
  p_subscription_id UUID,
  p_credit_type TEXT,
  p_amount INT,
  p_request_id TEXT,
  p_reason TEXT,
  p_actor_id UUID DEFAULT NULL
)
RETURNS TABLE(ok BOOLEAN, new_balance INT, error_message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current_balance INT;
  v_existing_balance INT;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RETURN QUERY SELECT FALSE, 0, 'Amount must be positive integer';
    RETURN;
  END IF;

  -- Idempotency check: prevent duplicate deductions for the same request_id
  SELECT balance_after INTO v_existing_balance
  FROM public.credit_ledger
  WHERE request_id = p_request_id
  LIMIT 1;

  IF FOUND THEN
    RETURN QUERY SELECT TRUE, v_existing_balance, 'Duplicate request_id ignored (idempotent)';
    RETURN;
  END IF;

  -- Lock subscription row to serialize concurrent credit mutations per owner
  PERFORM 1 FROM public.subscriptions WHERE id = p_subscription_id FOR UPDATE;

  SELECT COALESCE(balance_after, 0) INTO v_current_balance
  FROM public.credit_ledger
  WHERE owner_id = p_owner_id AND credit_type = p_credit_type
  ORDER BY created_at DESC, id DESC
  LIMIT 1;

  v_current_balance := COALESCE(v_current_balance, 0);

  IF v_current_balance < p_amount THEN
    RETURN QUERY SELECT FALSE, v_current_balance, 'Insufficient credit balance';
    RETURN;
  END IF;

  INSERT INTO public.credit_ledger (
    owner_id, workspace_id, subscription_id, credit_type,
    entry_type, delta, balance_after, request_id, reason, actor_id
  ) VALUES (
    p_owner_id, p_workspace_id, p_subscription_id, p_credit_type,
    'reservation', -p_amount, v_current_balance - p_amount,
    p_request_id, p_reason, COALESCE(p_actor_id, p_owner_id)
  );

  RETURN QUERY SELECT TRUE, v_current_balance - p_amount, NULL::TEXT;
END;
$$;

-- 3. Atomic Credit Refund (For failed AI tasks or aborted operations)
CREATE OR REPLACE FUNCTION public.refund_credit_atomic(
  p_owner_id UUID,
  p_workspace_id UUID,
  p_subscription_id UUID,
  p_credit_type TEXT,
  p_amount INT,
  p_request_id TEXT,
  p_reason TEXT,
  p_actor_id UUID DEFAULT NULL
)
RETURNS TABLE(ok BOOLEAN, new_balance INT, error_message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current_balance INT;
  v_existing_balance INT;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RETURN QUERY SELECT FALSE, 0, 'Refund amount must be positive integer';
    RETURN;
  END IF;

  SELECT balance_after INTO v_existing_balance
  FROM public.credit_ledger
  WHERE request_id = p_request_id
  LIMIT 1;

  IF FOUND THEN
    RETURN QUERY SELECT TRUE, v_existing_balance, 'Duplicate refund request_id ignored';
    RETURN;
  END IF;

  PERFORM 1 FROM public.subscriptions WHERE id = p_subscription_id FOR UPDATE;

  SELECT COALESCE(balance_after, 0) INTO v_current_balance
  FROM public.credit_ledger
  WHERE owner_id = p_owner_id AND credit_type = p_credit_type
  ORDER BY created_at DESC, id DESC
  LIMIT 1;

  v_current_balance := COALESCE(v_current_balance, 0);

  INSERT INTO public.credit_ledger (
    owner_id, workspace_id, subscription_id, credit_type,
    entry_type, delta, balance_after, request_id, reason, actor_id
  ) VALUES (
    p_owner_id, p_workspace_id, p_subscription_id, p_credit_type,
    'refund', p_amount, v_current_balance + p_amount,
    p_request_id, p_reason, COALESCE(p_actor_id, p_owner_id)
  );

  RETURN QUERY SELECT TRUE, v_current_balance + p_amount, NULL::TEXT;
END;
$$;

-- 4. Track AI provider source on master_contents (distinguish gemini_live vs mock_adapter)
ALTER TABLE public.master_contents
  ADD COLUMN IF NOT EXISTS generation_source TEXT NOT NULL DEFAULT 'mock_adapter'
    CHECK (generation_source IN ('gemini_live', 'mock_adapter'));
