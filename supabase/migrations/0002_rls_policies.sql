-- ============================================================================
-- MTC AI Marketing Hub — Phase 1 Row Level Security (0002_rls_policies.sql)
-- Strict multi-tenant isolation: Tenant A can NEVER read or mutate Tenant B.
-- ============================================================================

-- Enable RLS on ALL tables (Zero default access)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_profile_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardrail_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function: verify privileged Super Admin with enforced MFA (aal2)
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
      AND COALESCE(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
  );
$$;

-- ----------------------------------------------------------------------------
-- PROFILES: Owner reads/updates only own profile
-- ----------------------------------------------------------------------------
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ----------------------------------------------------------------------------
-- PLAN VERSIONS: Read-only catalog for authenticated users
-- ----------------------------------------------------------------------------
CREATE POLICY "plan_versions_select_active"
  ON public.plan_versions FOR SELECT
  TO authenticated
  USING (is_active = TRUE);

-- ----------------------------------------------------------------------------
-- SUBSCRIPTIONS: Owner reads own subscription only (mutations server-side)
-- ----------------------------------------------------------------------------
CREATE POLICY "subscriptions_select_own"
  ON public.subscriptions FOR SELECT
  USING (owner_id = auth.uid());

-- ----------------------------------------------------------------------------
-- CREDIT LEDGER: Owner reads own ledger only (immutable; server-side writes)
-- ----------------------------------------------------------------------------
CREATE POLICY "credit_ledger_select_own"
  ON public.credit_ledger FOR SELECT
  USING (owner_id = auth.uid());

-- ----------------------------------------------------------------------------
-- WORKSPACES: Owner reads/updates own workspaces only
-- ----------------------------------------------------------------------------
CREATE POLICY "workspaces_select_own"
  ON public.workspaces FOR SELECT
  USING (owner_id = auth.uid());

CREATE POLICY "workspaces_insert_own"
  ON public.workspaces FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "workspaces_update_own_active"
  ON public.workspaces FOR UPDATE
  USING (owner_id = auth.uid() AND lifecycle_status = 'active')
  WITH CHECK (owner_id = auth.uid());

-- ----------------------------------------------------------------------------
-- BRAND PROFILE VERSIONS: Workspace-scoped owner isolation
-- ----------------------------------------------------------------------------
CREATE POLICY "brand_profiles_select_own"
  ON public.brand_profile_versions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = brand_profile_versions.workspace_id
        AND w.owner_id = auth.uid()
    )
  );

CREATE POLICY "brand_profiles_insert_own"
  ON public.brand_profile_versions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = brand_profile_versions.workspace_id
        AND w.owner_id = auth.uid()
        AND w.lifecycle_status = 'active'
    )
  );

-- ----------------------------------------------------------------------------
-- PRODUCTS & CONTENT PILLARS: Workspace-scoped owner isolation
-- ----------------------------------------------------------------------------
CREATE POLICY "products_all_own"
  ON public.products FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = products.workspace_id
        AND w.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = products.workspace_id
        AND w.owner_id = auth.uid()
        AND w.lifecycle_status = 'active'
    )
  );

CREATE POLICY "content_pillars_all_own"
  ON public.content_pillars FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = content_pillars.workspace_id
        AND w.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = content_pillars.workspace_id
        AND w.owner_id = auth.uid()
        AND w.lifecycle_status = 'active'
    )
  );

-- ----------------------------------------------------------------------------
-- GUARDRAIL RULES: System rules readable by all; workspace rules owner-only
-- ----------------------------------------------------------------------------
CREATE POLICY "guardrails_select_system_or_own"
  ON public.guardrail_rules FOR SELECT
  USING (
    scope = 'system'
    OR EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = guardrail_rules.workspace_id
        AND w.owner_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- ADMIN TABLES: Strictly blocked for customer JWTs; MFA-verified Super Admin only
-- ----------------------------------------------------------------------------
CREATE POLICY "admin_users_select_self"
  ON public.admin_users FOR SELECT
  USING (id = auth.uid() AND is_active = TRUE);

CREATE POLICY "system_settings_admin_only"
  ON public.system_settings FOR ALL
  USING (public.is_verified_super_admin())
  WITH CHECK (public.is_verified_super_admin());

CREATE POLICY "admin_audit_logs_admin_read"
  ON public.admin_audit_logs FOR SELECT
  USING (public.is_verified_super_admin());

CREATE POLICY "admin_audit_logs_admin_insert"
  ON public.admin_audit_logs FOR INSERT
  WITH CHECK (public.is_verified_super_admin() AND actor_admin_id = auth.uid());
