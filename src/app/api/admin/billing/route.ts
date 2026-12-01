import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { requireSuperAdmin } from '@/lib/auth/guards';
import {
  calculateRevenueAnalytics,
  type PaymentRecordRow,
  type SubscriptionAnalyticsRow,
} from '@/lib/analytics/business-metrics';
import type { PlanCode } from '@/lib/entitlements/plans';

const reviewSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('approve_payment'),
    submissionId: z.string().uuid(),
    reviewNote: z.string().min(3).max(300),
  }),
  z.object({
    action: z.literal('reject_payment'),
    submissionId: z.string().uuid(),
    reviewNote: z.string().min(4).max(300),
  }),
  z.object({
    action: z.literal('refund_payment'),
    submissionId: z.string().uuid(),
    reviewNote: z.string().min(4).max(300),
  }),
  z.object({
    action: z.literal('update_payment_instructions'),
    bankName: z.string().min(2).max(120),
    accountName: z.string().min(2).max(120),
    accountNumber: z.string().min(3).max(60),
    duitnowEnabled: z.boolean(),
    instructionsBm: z.string().min(10).max(600),
    reason: z.string().min(4).max(300),
  }),
]);

export async function GET() {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase } = admin;

  const [{ data: subs }, { data: payments }, { data: billingEvents }, { data: instructions }] =
    await Promise.all([
      supabase
        .from('subscriptions')
        .select('id, owner_id, status, created_at, current_period_end, plan_versions(plan_code, price_myr)')
        .limit(500),
      supabase
        .from('manual_payment_submissions')
        .select('id, owner_id, subscription_id, action_type, amount_myr, payment_method, payment_reference, receipt_storage_key, customer_note, status, review_note, reviewed_at, created_at, plan_versions(plan_code, display_name), profiles(full_name, email, customer_code)')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('billing_events')
        .select('id, provider, provider_event_id, event_type, amount_myr, status, processed_at, created_at')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'manual_payment_instructions')
        .maybeSingle(),
    ]);

  const normalizedSubs: SubscriptionAnalyticsRow[] = (subs || []).map((s) => {
    const pv = s.plan_versions as unknown as { plan_code?: PlanCode; price_myr?: number } | null;
    return {
      id: s.id,
      ownerId: s.owner_id,
      planCode: pv?.plan_code || 'starter',
      priceMyr: Number(pv?.price_myr || 0),
      status: s.status,
      createdAt: s.created_at,
      currentPeriodEnd: s.current_period_end,
    };
  });

  const normalizedPayments: PaymentRecordRow[] = (payments || []).map((p) => {
    const pv = p.plan_versions as unknown as { plan_code?: PlanCode } | null;
    return {
      id: p.id,
      ownerId: p.owner_id,
      planCode: pv?.plan_code || 'starter',
      actionType: p.action_type,
      amountMyr: Number(p.amount_myr || 0),
      status: p.status,
      createdAt: p.created_at,
      reviewedAt: p.reviewed_at,
    };
  });

  const revenueAnalytics = calculateRevenueAnalytics(normalizedSubs, normalizedPayments);

  return NextResponse.json({
    ok: true,
    source: 'supabase_live',
    revenueAnalytics,
    manualPayments: payments || [],
    billingEvents: billingEvents || [],
    paymentInstructions: instructions?.value || null,
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase, adminId } = admin;
  const raw = await req.json().catch(() => null);
  const parsed = reviewSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ code: 'VALIDATION_ERROR', issues: parsed.error.issues }, { status: 400 });
  }

  const reqId = `bill_${randomUUID()}`;
  const data = parsed.data;

  if (data.action === 'update_payment_instructions') {
    const newValue = {
      bank_name: data.bankName,
      account_name: data.accountName,
      account_number: data.accountNumber,
      duitnow_enabled: data.duitnowEnabled,
      instructions_bm: data.instructionsBm,
      gateway_mode: 'manual_only',
    };

    const { error } = await supabase.from('system_settings').upsert(
      {
        key: 'manual_payment_instructions',
        value: newValue,
        updated_by: adminId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: 'update_manual_payment_instructions',
      target_type: 'system_settings',
      target_id: 'manual_payment_instructions',
      after_state: newValue,
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, paymentInstructions: newValue });
  }

  // Fetch submission
  const { data: subRow } = await supabase
    .from('manual_payment_submissions')
    .select('*, plan_versions(id, plan_code, content_limit, image_limit, chat_credits_limit)')
    .eq('id', data.submissionId)
    .maybeSingle();

  if (!subRow) {
    return NextResponse.json({ code: 'NOT_FOUND', message: 'Rekod pembayaran tidak ditemui.' }, { status: 404 });
  }

  if (data.action === 'reject_payment') {
    if (subRow.status !== 'pending') {
      return NextResponse.json({ code: 'INVALID_STATE', message: 'Hanya pembayaran berstatus pending boleh ditolak.' }, { status: 409 });
    }
    await supabase
      .from('manual_payment_submissions')
      .update({
        status: 'rejected',
        reviewed_by: adminId,
        reviewed_at: new Date().toISOString(),
        review_note: data.reviewNote,
        updated_at: new Date().toISOString(),
      })
      .eq('id', subRow.id);

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: 'manual_payment_rejected',
      target_type: 'manual_payment_submissions',
      target_id: subRow.id,
      before_state: { status: subRow.status },
      after_state: { status: 'rejected' },
      reason: data.reviewNote,
    });

    return NextResponse.json({ ok: true, status: 'rejected' });
  }

  if (data.action === 'refund_payment') {
    if (subRow.status !== 'approved') {
      return NextResponse.json({ code: 'INVALID_STATE', message: 'Hanya pembayaran yang telah diluluskan boleh ditanda refund.' }, { status: 409 });
    }
    await supabase
      .from('manual_payment_submissions')
      .update({
        status: 'refunded',
        reviewed_by: adminId,
        reviewed_at: new Date().toISOString(),
        review_note: data.reviewNote,
        updated_at: new Date().toISOString(),
      })
      .eq('id', subRow.id);

    await supabase.from('billing_events').insert({
      provider: 'manual',
      provider_event_id: `refund:${subRow.payment_reference}`,
      subscription_id: subRow.subscription_id,
      owner_id: subRow.owner_id,
      event_type: 'payment.refunded',
      amount_myr: -Number(subRow.amount_myr),
      status: 'processed',
      payload_redacted: { payment_reference: subRow.payment_reference, review_note: data.reviewNote },
    });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: 'manual_payment_refunded',
      target_type: 'manual_payment_submissions',
      target_id: subRow.id,
      before_state: { status: subRow.status },
      after_state: { status: 'refunded' },
      reason: data.reviewNote,
    });

    return NextResponse.json({ ok: true, status: 'refunded' });
  }

  // approve_payment: Prevent duplicate activation
  if (subRow.status !== 'pending') {
    return NextResponse.json(
      { code: 'ALREADY_PROCESSED', message: `Pembayaran ini sudah diproses (${subRow.status}). Pengaktifan pendua disekat.` },
      { status: 409 }
    );
  }

  const now = new Date();
  const periodStart = now.toISOString();
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const periodKey = `${now.toISOString().slice(0, 7)}-${subRow.id.slice(0, 6)}`;

  const { data: existingSub } = await supabase
    .from('subscriptions')
    .select('id, status, plan_version_id')
    .eq('owner_id', subRow.owner_id)
    .maybeSingle();

  let subscriptionId = existingSub?.id || subRow.subscription_id;
  if (existingSub) {
    await supabase
      .from('subscriptions')
      .update({
        plan_version_id: subRow.target_plan_version_id,
        status: 'active',
        current_period_start: periodStart,
        current_period_end: periodEnd,
        provider_name: 'manual',
        updated_at: periodStart,
      })
      .eq('id', existingSub.id);
  } else {
    const { data: createdSub } = await supabase
      .from('subscriptions')
      .insert({
        owner_id: subRow.owner_id,
        plan_version_id: subRow.target_plan_version_id,
        status: 'active',
        current_period_start: periodStart,
        current_period_end: periodEnd,
        provider_name: 'manual',
      })
      .select('id')
      .single();
    subscriptionId = createdSub?.id;
  }

  const pv = subRow.plan_versions as unknown as {
    content_limit?: number;
    image_limit?: number;
    chat_credits_limit?: number;
  } | null;

  if (subscriptionId && pv) {
    await supabase.rpc('grant_monthly_credits_atomic', {
      p_owner_id: subRow.owner_id,
      p_subscription_id: subscriptionId,
      p_period_key: periodKey,
      p_content_credits: pv.content_limit ?? 60,
      p_image_credits: pv.image_limit ?? 60,
      p_chat_credits: pv.chat_credits_limit ?? 300,
      p_actor_id: adminId,
      p_reason: `Pengaktifan manual disahkan (${subRow.payment_reference})`,
    });

    await supabase.from('subscription_history').insert({
      subscription_id: subscriptionId,
      owner_id: subRow.owner_id,
      previous_plan_version_id: existingSub?.plan_version_id || null,
      new_plan_version_id: subRow.target_plan_version_id,
      previous_status: existingSub?.status || null,
      new_status: 'active',
      change_type: subRow.action_type === 'renewal' ? 'renewed' : subRow.action_type === 'upgrade' ? 'upgraded' : 'activated',
      actor_id: adminId,
      reason: data.reviewNote,
      metadata: { paymentReference: subRow.payment_reference, amountMyr: subRow.amount_myr },
    });
  }

  await supabase
    .from('manual_payment_submissions')
    .update({
      status: 'approved',
      subscription_id: subscriptionId,
      reviewed_by: adminId,
      reviewed_at: periodStart,
      review_note: data.reviewNote,
      activated_period_start: periodStart,
      activated_period_end: periodEnd,
      updated_at: periodStart,
    })
    .eq('id', subRow.id);

  await supabase.from('billing_events').insert({
    provider: 'manual',
    provider_event_id: `approved:${subRow.payment_reference}`,
    subscription_id: subscriptionId,
    owner_id: subRow.owner_id,
    event_type: 'manual_payment.approved',
    amount_myr: Number(subRow.amount_myr),
    status: 'processed',
    payload_redacted: { payment_reference: subRow.payment_reference, payment_method: subRow.payment_method },
  });

  await supabase.from('admin_audit_logs').insert({
    actor_admin_id: adminId,
    request_id: reqId,
    action: 'manual_payment_approved',
    target_type: 'manual_payment_submissions',
    target_id: subRow.id,
    before_state: { status: 'pending' },
    after_state: { status: 'approved', subscription_id: subscriptionId, period_end: periodEnd },
    reason: data.reviewNote,
  });

  return NextResponse.json({
    ok: true,
    status: 'approved',
    subscriptionId,
    activatedPeriodEnd: periodEnd,
  });
}
