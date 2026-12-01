import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireCustomerSession } from '@/lib/auth/guards';
import { PLAN_CATALOG, type PlanCode } from '@/lib/entitlements/plans';
import {
  evaluateSubscriptionAccess,
  evaluatePlanChange,
  validateManualPaymentSubmission,
  createPaymentGatewaySession,
  type PaymentActionType,
} from '@/lib/billing/subscriptions';

const manualPaymentSchema = z.object({
  action: z.literal('submit_manual_payment'),
  targetPlanCode: z.enum(['starter', 'business', 'agency']),
  actionType: z.enum(['activation', 'renewal', 'upgrade', 'downgrade']).default('activation'),
  amountMyr: z.number().positive(),
  paymentMethod: z.enum(['bank_transfer', 'duitnow_qr', 'fpx_manual', 'other']).default('bank_transfer'),
  paymentReference: z.string().min(4).max(64),
  receiptStorageKey: z.string().max(300).optional().nullable(),
  customerNote: z.string().max(400).optional(),
});

const cancelSchema = z.object({
  action: z.literal('cancel_at_period_end'),
  reason: z.string().min(3).max(300).optional(),
});

const gatewayCheckSchema = z.object({
  action: z.literal('check_gateway'),
  provider: z.enum(['manual_only', 'stripe', 'billplz', 'toyyibpay', 'chip']),
  targetPlanCode: z.enum(['starter', 'business', 'agency']),
});

export async function GET() {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;

  const [
    { data: profile },
    { data: sub },
    { data: workspaces },
    { data: ledgerRows },
    { data: payments },
    { data: history },
    { data: settingsRow },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, customer_code, full_name, email, account_status')
      .eq('id', customer.userId)
      .maybeSingle(),
    supabase
      .from('subscriptions')
      .select('id, status, current_period_start, current_period_end, cancel_at_period_end, last_credit_grant_period, plan_version_id, plan_versions(plan_code, version, display_name, price_myr, social_limit, content_limit, image_limit, chat_credits_limit, ai_staff_count, included_ai_roles, multi_brand, advanced_analytics)')
      .eq('owner_id', customer.userId)
      .maybeSingle(),
    supabase
      .from('workspaces')
      .select('id, workspace_code, name, lifecycle_status')
      .eq('owner_id', customer.userId),
    supabase
      .from('credit_ledger')
      .select('id, credit_type, entry_type, delta, balance_after, reason, created_at')
      .eq('owner_id', customer.userId)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('manual_payment_submissions')
      .select('id, action_type, amount_myr, payment_method, payment_reference, receipt_storage_key, status, review_note, reviewed_at, created_at, plan_versions(plan_code, display_name)')
      .eq('owner_id', customer.userId)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('subscription_history')
      .select('id, previous_status, new_status, change_type, reason, created_at')
      .eq('owner_id', customer.userId)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'manual_payment_instructions')
      .maybeSingle(),
  ]);

  const workspaceIds = (workspaces || []).map((w) => w.id);
  const { count: connectedSocials } = workspaceIds.length
    ? await supabase
        .from('social_accounts')
        .select('id', { count: 'exact', head: true })
        .in('workspace_id', workspaceIds)
        .in('status', ['connected', 'expiring'])
    : { count: 0 };

  const latestBalance = (type: 'content' | 'image' | 'chat') => {
    const row = (ledgerRows || []).find((r) => r.credit_type === type);
    return row ? Number(row.balance_after) : 0;
  };

  const pv = (sub?.plan_versions as unknown as {
    plan_code?: PlanCode;
    version?: number;
    display_name?: string;
    price_myr?: number;
    social_limit?: number;
    content_limit?: number;
    image_limit?: number;
    chat_credits_limit?: number;
    ai_staff_count?: number;
    included_ai_roles?: string[];
    multi_brand?: boolean;
  } | null) || null;

  const planCode: PlanCode = pv?.plan_code || customer.planCode;
  const fallbackPlan = PLAN_CATALOG[planCode];

  const access = sub
    ? evaluateSubscriptionAccess(
        {
          id: sub.id,
          ownerId: customer.userId,
          planCode,
          planVersion: pv?.version || 1,
          status: sub.status,
          currentPeriodStart: sub.current_period_start,
          currentPeriodEnd: sub.current_period_end,
          lastCreditGrantPeriod: sub.last_credit_grant_period,
          cancelAtPeriodEnd: sub.cancel_at_period_end,
        },
        (profile?.account_status as 'active' | 'suspended') || 'active'
      )
    : { canUsePlatform: false, effectiveStatus: 'expired' as const, reason: 'Tiada langganan aktif.' };

  return NextResponse.json({
    ok: true,
    source: 'supabase_live',
    accountStatus: profile?.account_status || 'active',
    access,
    subscription: sub
      ? {
          id: sub.id,
          planCode,
          planVersion: pv?.version || 1,
          displayName: pv?.display_name || fallbackPlan.name,
          priceMyr: Number(pv?.price_myr ?? fallbackPlan.priceMyr),
          status: sub.status,
          currentPeriodStart: sub.current_period_start,
          currentPeriodEnd: sub.current_period_end,
          cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
          limits: {
            socialLimit: pv?.social_limit ?? fallbackPlan.socialLimit,
            contentLimit: pv?.content_limit ?? fallbackPlan.contentLimit,
            imageLimit: pv?.image_limit ?? fallbackPlan.imageLimit,
            chatCreditsLimit: pv?.chat_credits_limit ?? fallbackPlan.chatCreditsLimit,
            aiStaffCount: pv?.ai_staff_count ?? fallbackPlan.aiStaffCount,
            includedAiRoles: pv?.included_ai_roles ?? fallbackPlan.includedAiRoles,
            multiBrand: pv?.multi_brand ?? fallbackPlan.multiBrand,
            dailyMasterCyclesPerBrand: 2,
          },
        }
      : null,
    usage: {
      remainingCredits: {
        content: latestBalance('content'),
        image: latestBalance('image'),
        chat: latestBalance('chat'),
      },
      connectedSocials: connectedSocials ?? 0,
      workspaceCount: workspaceIds.length,
    },
    paymentInstructions: settingsRow?.value || {
      bank_name: 'Maybank Islamic (Akan ditetapkan oleh Super Admin)',
      account_name: 'MTC AI MARKETING HUB',
      account_number: 'Sila rujuk arahan rasmi Super Admin',
      duitnow_enabled: true,
      instructions_bm:
        'Buat pindahan mengikut jumlah pelan, masukkan nombor rujukan unik anda, dan muat naik resit (pilihan). Langganan hanya diaktifkan selepas pengesahan Super Admin.',
      gateway_mode: 'manual_only',
    },
    paymentHistory: payments || [],
    subscriptionHistory: history || [],
    usageHistory: ledgerRows || [],
    catalog: Object.values(PLAN_CATALOG),
  });
}

export async function POST(req: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;
  const raw = await req.json().catch(() => null);

  if (raw?.action === 'check_gateway') {
    const parsed = gatewayCheckSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ code: 'VALIDATION_ERROR', issues: parsed.error.issues }, { status: 400 });
    }
    const res = createPaymentGatewaySession(parsed.data.provider, parsed.data.targetPlanCode);
    return NextResponse.json(res, { status: res.ok ? 200 : 403 });
  }

  if (raw?.action === 'cancel_at_period_end') {
    const parsed = cancelSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ code: 'VALIDATION_ERROR', issues: parsed.error.issues }, { status: 400 });
    }
    const { data: sub } = await supabase
      .from('subscriptions')
      .select('id, status, plan_version_id')
      .eq('owner_id', customer.userId)
      .maybeSingle();
    if (!sub) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Langganan tidak ditemui.' }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      message:
        'Permintaan pembatalan pada hujung tempoh telah direkodkan. Sila hubungi sokongan jika anda ingin menyambung semula sebelum tamat tempoh.',
      status: sub.status,
    });
  }

  const parsed = manualPaymentSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ code: 'VALIDATION_ERROR', issues: parsed.error.issues }, { status: 400 });
  }

  const input = parsed.data;

  // Check existing payment references to prevent duplicates
  const { data: existingRefs } = await supabase
    .from('manual_payment_submissions')
    .select('payment_reference')
    .eq('owner_id', customer.userId);

  const refSet = new Set((existingRefs || []).map((r) => String(r.payment_reference).toUpperCase()));
  const check = validateManualPaymentSubmission(
    {
      ownerId: customer.userId,
      targetPlanCode: input.targetPlanCode,
      actionType: input.actionType as PaymentActionType,
      amountMyr: input.amountMyr,
      paymentMethod: input.paymentMethod,
      paymentReference: input.paymentReference,
      receiptStorageKey: input.receiptStorageKey,
      customerNote: input.customerNote,
    },
    refSet
  );

  if (!check.ok || !check.normalizedReference) {
    return NextResponse.json({ code: 'PAYMENT_VALIDATION_FAILED', message: check.error }, { status: 400 });
  }

  // Fetch latest active plan_version for targetPlanCode
  const { data: targetPlanVersion } = await supabase
    .from('plan_versions')
    .select('id, plan_code, price_myr')
    .eq('plan_code', input.targetPlanCode)
    .eq('is_active', true)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!targetPlanVersion) {
    return NextResponse.json({ code: 'PLAN_NOT_FOUND', message: 'Versi pelan aktif tidak ditemui.' }, { status: 404 });
  }

  const { data: inserted, error } = await supabase
    .from('manual_payment_submissions')
    .insert({
      owner_id: customer.userId,
      subscription_id: customer.subscriptionId,
      target_plan_version_id: targetPlanVersion.id,
      action_type: input.actionType,
      amount_myr: input.amountMyr,
      payment_method: input.paymentMethod,
      payment_reference: check.normalizedReference,
      receipt_storage_key: input.receiptStorageKey || null,
      customer_note: input.customerNote || '',
      status: 'pending', // NEVER auto-activated on customer upload
    })
    .select('id, payment_reference, status, amount_myr, created_at')
    .single();

  if (error) {
    const isDuplicate = error.code === '23505';
    return NextResponse.json(
      {
        code: isDuplicate ? 'DUPLICATE_PAYMENT_REFERENCE' : 'DB_ERROR',
        message: isDuplicate
          ? `Nombor rujukan "${check.normalizedReference}" sudah pernah dihantar.`
          : error.message,
      },
      { status: isDuplicate ? 409 : 500 }
    );
  }

  // Compute plan change guidance (warnings for downgrade)
  const { count: wsCount } = await supabase
    .from('workspaces')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', customer.userId);

  const changeEval = evaluatePlanChange({
    currentPlanCode: customer.planCode,
    targetPlanCode: input.targetPlanCode,
    currentBalances: { content: 0, image: 0, chat: 0 },
    connectedSocialCount: 0,
    workspaceCount: wsCount ?? 1,
  });

  return NextResponse.json(
    {
      ok: true,
      submission: inserted,
      status: 'pending',
      warnings: changeEval.warnings,
      message:
        'Bukti pembayaran anda telah direkodkan sebagai Menunggu Pengesahan. Langganan akan diaktifkan selepas semakan Super Admin.',
    },
    { status: 201 }
  );
}
