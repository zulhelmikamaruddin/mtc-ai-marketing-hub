-- ============================================================================
-- MTC AI MARKETING HUB — PHASE 6.1 CUSTOMER PROVISIONING RLS FIX
-- Root Cause Fixed:
--   `public.profiles` previously had SELECT & UPDATE RLS policies only,
--   blocking new authenticated customers from bootstrapping their own
--   `profiles` row (which cascaded into FK failures on `workspaces` and
--   HTTP 500 across all 7 Customer APIs).
-- Safe & Non-Destructive: Additive policy only; never weakens tenant isolation.
-- ============================================================================

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid() AND account_status = 'active');
