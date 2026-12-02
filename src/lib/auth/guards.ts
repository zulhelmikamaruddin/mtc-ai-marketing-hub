import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { PLAN_CATALOG, type PlanCode } from '@/lib/entitlements/plans';

export interface AuthenticatedCustomer {
  userId: string;
  email: string;
  workspaceId: string;
  workspaceCode: string;
  workspaceName: string;
  subscriptionId: string | null;
  subscriptionStatus: 'inactive' | 'trial' | 'active' | 'past_due' | 'cancelled' | 'expired';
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

  // Use server-only admin client strictly for idempotent initial bootstrap (profiles/workspace)
  // AFTER user JWT is verified above; all downstream API queries remain user-scoped under RLS.
  const bootstrapDb = createSupabaseAdminClient() ?? supabase;

  // 1. Ensure profile exists (blank customer start)
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();

  if (!existingProfile) {
    const customerCode = `CUST-${user.id.slice(0, 6).toUpperCase()}`;
    const { error: profileErr } = await bootstrapDb.from('profiles').upsert(
      {
        id: user.id,
        customer_code: customerCode,
        full_name: (user.user_metadata?.full_name as string) || '',
        email: user.email || '',
      },
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (profileErr) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            code: 'PROFILE_PROVISIONING_FAILED',
            message: `Gagal menyediakan profil pelanggan (${profileErr.code || 'RLS_ERROR'}).`,
          },
          { status: 500 }
        ),
      };
    }
  }

  // 2. Read actual subscription (NEVER silently assign fake paid Starter subscriptions)
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('id, plan_version_id, status, plan_versions(plan_code)')
    .eq('owner_id', user.id)
    .maybeSingle();

  let planCode: PlanCode = 'starter';
  let subscriptionStatus: AuthenticatedCustomer['subscriptionStatus'] = 'inactive';

  if (sub) {
    const pv = sub.plan_versions as unknown as { plan_code?: PlanCode } | null;
    if (pv?.plan_code && pv.plan_code in PLAN_CATALOG) {
      planCode = pv.plan_code;
    }
    const st = String(sub.status || 'inactive');
    if (st === 'trial' || st === 'active' || st === 'past_due' || st === 'cancelled' || st === 'expired') {
      subscriptionStatus = st;
    }
  }

  // 3. Ensure at least one workspace exists; new customer Brand Intelligence starts 100% BLANK (0/14)
  let { data: ws } = await supabase
    .from('workspaces')
    .select('id, workspace_code, name')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!ws) {
    const wsCode = `WS-${user.id.slice(0, 6).toUpperCase()}`;
    const { data: createdWs, error: wsErr } = await bootstrapDb
      .from('workspaces')
      .insert({
        workspace_code: wsCode,
        owner_id: user.id,
        name: 'Workspace Baharu',
        industry: '',
      })
      .select('id, workspace_code, name')
      .single();

    if (wsErr || !createdWs) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            code: 'WORKSPACE_INIT_FAILED',
            message: `Gagal memulakan workspace pelanggan (${wsErr?.code || 'DB_ERROR'}).`,
          },
          { status: 500 }
        ),
      };
    }

    ws = createdWs;

    await bootstrapDb.from('brand_profile_versions').insert({
      workspace_id: ws.id,
      version: 1,
      completeness_units: 0,
      is_current: true,
    });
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
      subscriptionId: sub ? sub.id : null,
      subscriptionStatus,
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
