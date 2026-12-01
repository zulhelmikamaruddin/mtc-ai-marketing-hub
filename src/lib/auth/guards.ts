import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { PLAN_CATALOG, type PlanCode } from '@/lib/entitlements/plans';

export interface AuthenticatedCustomer {
  userId: string;
  email: string;
  workspaceId: string;
  workspaceCode: string;
  workspaceName: string;
  subscriptionId: string;
  planCode: PlanCode;
}

export async function requireCustomerSession(): Promise<
  | { ok: true; data: AuthenticatedCustomer; supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>> }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: 'SUPABASE_NOT_CONFIGURED', message: 'Supabase belum dikonfigurasi.' },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();

  if (authErr || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: 'UNAUTHORIZED', message: 'Sila log masuk terlebih dahulu.' },
        { status: 401 }
      ),
    };
  }

  // Ensure profile exists (blank customer start)
  const customerCode = `CUST-${user.id.slice(0, 6).toUpperCase()}`;
  await supabase.from('profiles').upsert(
    {
      id: user.id,
      customer_code: customerCode,
      full_name: (user.user_metadata?.full_name as string) || '',
      email: user.email || '',
    },
    { onConflict: 'id', ignoreDuplicates: true }
  );

  // Ensure subscription exists (defaults to starter trial)
  let { data: sub } = await supabase
    .from('subscriptions')
    .select('id, plan_version_id, status, plan_versions(plan_code)')
    .eq('owner_id', user.id)
    .maybeSingle();

  let planCode: PlanCode = 'starter';

  if (!sub) {
    const { data: starterPlan } = await supabase
      .from('plan_versions')
      .select('id, plan_code')
      .eq('plan_code', 'starter')
      .eq('is_active', true)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (starterPlan) {
      const periodEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      const { data: insertedSub } = await supabase
        .from('subscriptions')
        .insert({
          owner_id: user.id,
          plan_version_id: starterPlan.id,
          status: 'trial',
          current_period_end: periodEnd,
        })
        .select('id, plan_version_id, status')
        .single();

      if (insertedSub) {
        sub = { ...insertedSub, plan_versions: { plan_code: 'starter' } } as unknown as typeof sub;
      }
    }
  } else {
    const pv = sub.plan_versions as unknown as { plan_code?: PlanCode } | null;
    if (pv?.plan_code && pv.plan_code in PLAN_CATALOG) {
      planCode = pv.plan_code;
    }
  }

  // Ensure at least one workspace exists; new customer brand profile starts 100% BLANK (0/14)
  let { data: ws } = await supabase
    .from('workspaces')
    .select('id, workspace_code, name')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!ws) {
    const wsCode = `WS-${user.id.slice(0, 6).toUpperCase()}`;
    const { data: createdWs } = await supabase
      .from('workspaces')
      .insert({
        workspace_code: wsCode,
        owner_id: user.id,
        name: 'Workspace Baharu',
        industry: '',
      })
      .select('id, workspace_code, name')
      .single();

    ws = createdWs;

    if (ws) {
      await supabase.from('brand_profile_versions').insert({
        workspace_id: ws.id,
        version: 1,
        completeness_units: 0,
        is_current: true,
      });
    }
  }

  if (!ws || !sub) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: 'WORKSPACE_INIT_FAILED', message: 'Gagal memulakan workspace pelanggan.' },
        { status: 500 }
      ),
    };
  }

  return {
    ok: true,
    supabase,
    data: {
      userId: user.id,
      email: user.email || '',
      workspaceId: ws.id,
      workspaceCode: ws.workspace_code,
      workspaceName: ws.name,
      subscriptionId: sub.id,
      planCode,
    },
  };
}

export async function requireSuperAdmin(): Promise<
  | { ok: true; adminId: string; email: string; role: string; supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>> }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: 'SUPABASE_NOT_CONFIGURED', message: 'Supabase belum dikonfigurasi.' },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: 'UNAUTHORIZED', message: 'Akses Super Admin memerlukan log masuk.' },
        { status: 401 }
      ),
    };
  }

  const { data: adminRow } = await supabase
    .from('admin_users')
    .select('id, email, role, is_active')
    .eq('id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (!adminRow) {
    return {
      ok: false,
      response: NextResponse.json(
        { code: 'FORBIDDEN', message: 'Akaun ini tidak dibenarkan mengakses API Super Admin.' },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    adminId: adminRow.id,
    email: adminRow.email,
    role: adminRow.role,
    supabase,
  };
}
