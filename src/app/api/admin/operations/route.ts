import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { requireSuperAdmin } from '@/lib/auth/guards';
import {
  calculateAiCostAnalytics,
  type AiRunAnalyticsRow,
  type CostLedgerRow,
} from '@/lib/analytics/business-metrics';
import type { PlanCode } from '@/lib/entitlements/plans';

const opsActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_ai_role'),
    roleCode: z.enum(['manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist']),
    modelName: z.string().min(3).max(80),
    promptVersion: z.string().min(2).max(30),
    systemPrompt: z.string().min(10).max(2000),
    isEnabled: z.boolean(),
    reason: z.string().min(4).max(300),
  }),
  z.object({
    action: z.literal('update_cost_caps'),
    dailyCapMyr: z.number().nonnegative(),
    monthlyCapMyr: z.number().nonnegative(),
    alertThresholdPct: z.number().int().min(10).max(100),
    blockPaidImageAi: z.boolean(),
    reason: z.string().min(4).max(300),
  }),
  z.object({
    action: z.literal('record_cost_entry'),
    periodMonth: z.string().regex(/^\d{4}-\d{2}$/),
    category: z.enum(['ai_provider', 'infrastructure', 'payment_fee', 'other']),
    providerName: z.string().min(2).max(80),
    costBasis: z.enum(['actual', 'estimated']),
    amountMyr: z.number().nonnegative(),
    notes: z.string().max(300).default(''),
    reason: z.string().min(4).max(300),
  }),
  z.object({
    action: z.literal('toggle_maintenance_mode'),
    enabled: z.boolean(),
    reason: z.string().min(4).max(300),
  }),
]);

export async function GET() {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase } = admin;

  const [
    { data: aiRuns },
    { data: aiRoles },
    { data: costLedger },
    { data: approvedPayments },
    { data: settings },
    { data: auditLogs },
    { data: incidents },
  ] = await Promise.all([
    supabase
      .from('ai_runs')
      .select('workspace_id, role_code, model_name, input_tokens, output_tokens, image_calls, estimated_cost_myr, actual_cost_myr, cost_basis, plan_code, created_at')
      .order('created_at', { ascending: false })
      .limit(500),
    supabase.from('ai_roles').select('*').order('role_code', { ascending: true }),
    supabase
      .from('cost_ledger')
      .select('id, period_month, category, provider_name, cost_basis, amount_myr, notes, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('manual_payment_submissions')
      .select('amount_myr, status')
      .in('status', ['approved', 'refunded']),
    supabase.from('system_settings').select('key, value, updated_at'),
    supabase
      .from('admin_audit_logs')
      .select('id, action, target_type, target_id, reason, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('incidents')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  const settingsMap = Object.fromEntries((settings || []).map((s) => [s.key, s.value]));
  const capsRaw = (settingsMap.ai_cost_alerts || {}) as {
    daily_cap_myr?: number;
    monthly_cap_myr?: number;
    alert_threshold_pct?: number;
  };

  const netCollected = (approvedPayments || []).reduce(
    (sum, p) => sum + (p.status === 'refunded' ? -Number(p.amount_myr || 0) : Number(p.amount_myr || 0)),
    0
  );

  const normalizedRuns: AiRunAnalyticsRow[] = (aiRuns || []).map((r) => ({
    workspaceId: r.workspace_id,
    planCode: (r.plan_code as PlanCode) || undefined,
    roleCode: r.role_code,
    modelName: r.model_name,
    inputTokens: Number(r.input_tokens || 0),
    outputTokens: Number(r.output_tokens || 0),
    imageCalls: Number(r.image_calls || 0),
    estimatedCostMyr: Number(r.estimated_cost_myr || 0),
    actualCostMyr: r.actual_cost_myr !== null ? Number(r.actual_cost_myr) : null,
    costBasis: (r.cost_basis as AiRunAnalyticsRow['costBasis']) || 'estimated',
    createdAt: r.created_at,
  }));

  const normalizedCosts: CostLedgerRow[] = (costLedger || []).map((c) => ({
    category: c.category,
    providerName: c.provider_name,
    costBasis: c.cost_basis,
    amountMyr: Number(c.amount_myr || 0),
  }));

  const aiCostAnalytics = calculateAiCostAnalytics(
    normalizedRuns,
    normalizedCosts,
    Number(netCollected.toFixed(2)),
    {
      dailyCapMyr: Number(capsRaw.daily_cap_myr ?? 120),
      monthlyCapMyr: Number(capsRaw.monthly_cap_myr ?? 2800),
      alertThresholdPct: Number(capsRaw.alert_threshold_pct ?? 80),
    }
  );

  return NextResponse.json({
    ok: true,
    source: 'supabase_live',
    aiCostAnalytics,
    aiRoles: aiRoles || [],
    costLedger: costLedger || [],
    systemSettings: settingsMap,
    auditLogs: auditLogs || [],
    incidents: incidents || [],
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase, adminId } = admin;
  const raw = await req.json().catch(() => null);
  const parsed = opsActionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ code: 'VALIDATION_ERROR', issues: parsed.error.issues }, { status: 400 });
  }

  const reqId = `ops_${randomUUID()}`;
  const data = parsed.data;

  if (data.action === 'update_ai_role') {
    const { data: existing } = await supabase
      .from('ai_roles')
      .select('*')
      .eq('role_code', data.roleCode)
      .maybeSingle();

    if (existing?.is_locked && !data.isEnabled) {
      return NextResponse.json(
        { code: 'LOCKED_SAFETY_ROLE', message: 'Peranan keselamatan wajib (AI Reviewer) tidak boleh dinyahaktifkan.' },
        { status: 400 }
      );
    }

    const { data: updated, error } = await supabase
      .from('ai_roles')
      .update({
        model_name: data.modelName,
        prompt_version: data.promptVersion,
        system_prompt: data.systemPrompt,
        is_enabled: existing?.is_locked ? true : data.isEnabled,
        updated_by: adminId,
        updated_at: new Date().toISOString(),
      })
      .eq('role_code', data.roleCode)
      .select('*')
      .single();

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: 'ai_role_updated',
      target_type: 'ai_roles',
      target_id: data.roleCode,
      before_state: existing || {},
      after_state: updated,
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, aiRole: updated });
  }

  if (data.action === 'update_cost_caps') {
    const value = {
      daily_cap_myr: data.dailyCapMyr,
      monthly_cap_myr: data.monthlyCapMyr,
      alert_threshold_pct: data.alertThresholdPct,
      block_paid_image_ai: data.blockPaidImageAi,
      dev_target_cost_myr: 0,
    };

    const { error } = await supabase.from('system_settings').upsert(
      { key: 'ai_cost_alerts', value, updated_by: adminId, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: 'ai_cost_caps_updated',
      target_type: 'system_settings',
      target_id: 'ai_cost_alerts',
      after_state: value,
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, aiCostAlerts: value });
  }

  if (data.action === 'record_cost_entry') {
    const { data: inserted, error } = await supabase
      .from('cost_ledger')
      .insert({
        period_month: data.periodMonth,
        category: data.category,
        provider_name: data.providerName,
        cost_basis: data.costBasis,
        amount_myr: data.amountMyr,
        notes: data.notes,
        recorded_by: adminId,
      })
      .select('*')
      .single();

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: 'cost_ledger_recorded',
      target_type: 'cost_ledger',
      target_id: inserted.id,
      after_state: inserted,
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, entry: inserted }, { status: 201 });
  }

  // toggle_maintenance_mode
  const val = { enabled: data.enabled, reason: data.reason };
  const { error } = await supabase.from('system_settings').upsert(
    { key: 'maintenance_mode', value: val, updated_by: adminId, updated_at: new Date().toISOString() },
    { onConflict: 'key' }
  );

  if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

  await supabase.from('admin_audit_logs').insert({
    actor_admin_id: adminId,
    request_id: reqId,
    action: data.enabled ? 'maintenance_mode_enabled' : 'maintenance_mode_disabled',
    target_type: 'system_settings',
    target_id: 'maintenance_mode',
    after_state: val,
    reason: data.reason,
  });

  return NextResponse.json({ ok: true, maintenanceMode: val });
}
