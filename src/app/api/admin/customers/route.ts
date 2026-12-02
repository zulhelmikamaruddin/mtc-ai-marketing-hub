import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { requireSuperAdmin } from '@/lib/auth/guards';
import { validateCreditDeduction, type PlanCode } from '@/lib/entitlements/plans';

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('set_customer_status'),
    ownerId: z.string().uuid(),
    accountStatus: z.enum(['active', 'suspended']),
    reason: z.string().min(4).max(300),
  }),
  z.object({
    action: z.literal('set_workspace_automation'),
    workspaceId: z.string().uuid(),
    automationStatus: z.enum(['active', 'paused']),
    reason: z.string().min(4).max(300),
  }),
  z.object({
    action: z.literal('adjust_credits'),
    ownerId: z.string().uuid(),
    subscriptionId: z.string().uuid(),
    creditType: z.enum(['content', 'image', 'chat']),
    mode: z.enum(['add', 'deduct']),
    amount: z.number().int().positive(),
    reason: z.string().min(4).max(300),
  }),
  z.object({
    action: z.literal('create_plan_version'),
    planCode: z.enum(['starter', 'business', 'agency']),
    displayName: z.string().min(3).max(80),
    priceMyr: z.number().nonnegative(),
    socialLimit: z.number().int().positive(),
    contentLimit: z.number().int().positive(),
    imageLimit: z.number().int().positive(),
    chatCreditsLimit: z.number().int().nonnegative(),
    reason: z.string().min(4).max(300),
  }),
  z.object({
    action: z.literal('extend_subscription'),
    subscriptionId: z.string().uuid(),
    ownerId: z.string().uuid(),
    extraDays: z.number().int().min(1).max(365),
    reason: z.string().min(4).max(300),
  }),
]);

export async function GET() {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase } = admin;

  const [
    { data: profiles },
    { data: subscriptions },
    { data: workspaces },
    { data: planVersions },
    { data: socialAccounts },
    { data: brandProfiles },
    { data: creditRows },
    { data: publishJobs },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, customer_code, full_name, email, account_status, last_active_at, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('subscriptions')
      .select('id, owner_id, status, current_period_start, current_period_end, plan_version_id, plan_versions(plan_code, version, display_name, price_myr)')
      .order('updated_at', { ascending: false })
      .limit(100),
    supabase
      .from('workspaces')
      .select('id, workspace_code, owner_id, name, industry, lifecycle_status, automation_status, daily_gen_enabled, morning_time_myt, evening_time_myt, last_activity_at, created_at')
      .order('created_at', { ascending: false })
      .limit(150),
    supabase
      .from('plan_versions')
      .select('*')
      .order('plan_code', { ascending: true })
      .order('version', { ascending: false }),
    supabase.from('social_accounts').select('id, workspace_id, status').limit(500),
    supabase
      .from('brand_profile_versions')
      .select('workspace_id, completeness_units')
      .eq('is_current', true)
      .limit(200),
    supabase
      .from('credit_ledger')
      .select('owner_id, credit_type, balance_after, created_at')
      .order('created_at', { ascending: false })
      .limit(500),
    supabase.from('publish_jobs').select('id, workspace_id, state').limit(500),
  ]);

  return NextResponse.json({
    ok: true,
    source: 'supabase_live',
    customers: profiles || [],
    subscriptions: subscriptions || [],
    workspaces: workspaces || [],
    planVersions: planVersions || [],
    aggregates: {
      socialAccounts: socialAccounts || [],
      brandProfiles: brandProfiles || [],
      creditRows: creditRows || [],
      publishJobs: publishJobs || [],
    },
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase, adminId } = admin;
  const raw = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ code: 'VALIDATION_ERROR', issues: parsed.error.issues }, { status: 400 });
  }

  const reqId = `adm_${randomUUID()}`;
  const data = parsed.data;

  if (data.action === 'set_customer_status') {
    const { data: before } = await supabase
      .from('profiles')
      .select('id, account_status')
      .eq('id', data.ownerId)
      .maybeSingle();

    const { error } = await supabase
      .from('profiles')
      .update({ account_status: data.accountStatus, updated_at: new Date().toISOString() })
      .eq('id', data.ownerId);

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    // Pause workspaces automatically when customer is suspended
    if (data.accountStatus === 'suspended') {
      await supabase
        .from('workspaces')
        .update({ lifecycle_status: 'suspended', automation_status: 'paused', updated_at: new Date().toISOString() })
        .eq('owner_id', data.ownerId);
    } else {
      await supabase
        .from('workspaces')
        .update({ lifecycle_status: 'active', updated_at: new Date().toISOString() })
        .eq('owner_id', data.ownerId);
    }

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: `customer_${data.accountStatus}`,
      target_type: 'profile',
      target_id: data.ownerId,
      before_state: before || {},
      after_state: { account_status: data.accountStatus },
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, status: data.accountStatus });
  }

  if (data.action === 'set_workspace_automation') {
    const { data: before } = await supabase
      .from('workspaces')
      .select('id, automation_status')
      .eq('id', data.workspaceId)
      .maybeSingle();

    const { error } = await supabase
      .from('workspaces')
      .update({ automation_status: data.automationStatus, updated_at: new Date().toISOString() })
      .eq('id', data.workspaceId);

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: `workspace_automation_${data.automationStatus}`,
      target_type: 'workspace',
      target_id: data.workspaceId,
      before_state: before || {},
      after_state: { automation_status: data.automationStatus },
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, automationStatus: data.automationStatus });
  }

  if (data.action === 'adjust_credits') {
    const { data: latest } = await supabase
      .from('credit_ledger')
      .select('balance_after')
      .eq('owner_id', data.ownerId)
      .eq('credit_type', data.creditType)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const currentBalance = latest ? Number(latest.balance_after) : 0;
    let newBalance = currentBalance + data.amount;
    let delta = data.amount;

    if (data.mode === 'deduct') {
      const check = validateCreditDeduction(currentBalance, data.amount);
      if (!check.ok || check.newBalance === undefined) {
        return NextResponse.json({ code: 'NEGATIVE_BALANCE_BLOCKED', message: check.error }, { status: 400 });
      }
      newBalance = check.newBalance;
      delta = -data.amount;
    }

    const { error } = await supabase.from('credit_ledger').insert({
      owner_id: data.ownerId,
      subscription_id: data.subscriptionId,
      credit_type: data.creditType,
      entry_type: data.mode === 'add' ? 'admin_add' : 'admin_deduct',
      delta,
      balance_after: newBalance,
      request_id: reqId,
      reason: data.reason,
      actor_id: adminId,
    });

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: `credit_${data.mode}`,
      target_type: 'credit_ledger',
      target_id: data.ownerId,
      before_state: { credit_type: data.creditType, balance: currentBalance },
      after_state: { credit_type: data.creditType, balance: newBalance, delta },
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, creditType: data.creditType, balanceAfter: newBalance });
  }

  if (data.action === 'create_plan_version') {
    const { data: latest } = await supabase
      .from('plan_versions')
      .select('*')
      .eq('plan_code', data.planCode)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVersion = (latest?.version ?? 0) + 1;
    const isStarter = (data.planCode as PlanCode) === 'starter';
    const isAgency = (data.planCode as PlanCode) === 'agency';

    const { data: inserted, error } = await supabase
      .from('plan_versions')
      .insert({
        plan_code: data.planCode,
        version: nextVersion,
        display_name: data.displayName,
        price_myr: data.priceMyr,
        social_limit: data.socialLimit,
        content_limit: data.contentLimit,
        image_limit: data.imageLimit,
        ai_staff_count: isStarter ? 2 : 6,
        included_ai_roles: isStarter
          ? ['manager', 'copywriter']
          : ['manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist'],
        master_image_included: true,
        deterministic_resize_included: true,
        mandatory_compliance_included: true,
        chat_credits_limit: data.chatCreditsLimit,
        multi_brand: isAgency,
        advanced_analytics: !isStarter,
        is_active: true,
      })
      .select('*')
      .single();

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: 'plan_version_created',
      target_type: 'plan_versions',
      target_id: inserted.id,
      before_state: latest || {},
      after_state: inserted,
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, planVersion: inserted }, { status: 201 });
  }

  // extend_subscription
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('id, status, current_period_end, plan_version_id')
    .eq('id', data.subscriptionId)
    .maybeSingle();

  if (!sub) {
    return NextResponse.json({ code: 'NOT_FOUND', message: 'Langganan tidak ditemui.' }, { status: 404 });
  }

  const baseDate = Math.max(Date.now(), new Date(sub.current_period_end).getTime());
  const newEnd = new Date(baseDate + data.extraDays * 24 * 60 * 60 * 1000).toISOString();

  const { error } = await supabase
    .from('subscriptions')
    .update({ status: 'active', current_period_end: newEnd, updated_at: new Date().toISOString() })
    .eq('id', sub.id);

  if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

  await supabase.from('subscription_history').insert({
    subscription_id: sub.id,
    owner_id: data.ownerId,
    previous_plan_version_id: sub.plan_version_id,
    new_plan_version_id: sub.plan_version_id,
    previous_status: sub.status,
    new_status: 'active',
    change_type: 'admin_extended',
    actor_id: adminId,
    reason: data.reason,
    metadata: { extraDays: data.extraDays, newPeriodEnd: newEnd },
  });

  await supabase.from('admin_audit_logs').insert({
    actor_admin_id: adminId,
    request_id: reqId,
    action: 'subscription_extended',
    target_type: 'subscriptions',
    target_id: sub.id,
    before_state: { current_period_end: sub.current_period_end, status: sub.status },
    after_state: { current_period_end: newEnd, status: 'active' },
    reason: data.reason,
  });

  return NextResponse.json({ ok: true, currentPeriodEnd: newEnd });
}
