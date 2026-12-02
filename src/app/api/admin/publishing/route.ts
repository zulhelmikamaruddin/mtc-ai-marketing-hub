import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireSuperAdmin } from '@/lib/auth/guards';

const AdminActionSchema = z.object({
  action: z.enum([
    'toggle_global_pause',
    'pause_workspace_automation',
    'resume_workspace_automation',
    'retry_failed_job',
  ]),
  enabled: z.boolean().optional(),
  targetId: z.string().optional(),
  reason: z.string().min(3, 'Sebab wajib diisi untuk rekod audit.').max(300),
});

export async function GET() {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase } = admin;
  const [{ data: pauseRow }, { data: jobs }, { data: accounts }, { data: errorLogs }] =
    await Promise.all([
      supabase
        .from('system_settings')
        .select('value, updated_at')
        .eq('key', 'emergency_global_pause')
        .maybeSingle(),
      supabase
        .from('publish_jobs')
        .select('id, workspace_id, state, adapter_mode, attempts, last_error_code, last_error_message, scheduled_at_utc')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('social_accounts')
        .select('id, provider, status, token_expires_at')
        .limit(200),
      supabase
        .from('social_api_error_logs')
        .select('id, provider, error_code, error_message, is_transient, created_at')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

  const list = jobs || [];
  const queueSummary = {
    queued: list.filter((j) => j.state === 'queued').length,
    leased: list.filter((j) => j.state === 'leased').length,
    published: list.filter((j) => j.state === 'published').length,
    failed: list.filter((j) => j.state === 'failed').length,
    unknownOutcome: list.filter((j) => j.state === 'unknown_outcome').length,
  };

  const accList = accounts || [];
  const providerList = [
    { id: 'facebook_page', name: 'Facebook Page API', status: 'Mock Adapter (Fasa 7)' },
    { id: 'threads', name: 'Threads Publishing API', status: 'Mock Adapter (Fasa 7)' },
    { id: 'instagram_pro', name: 'Instagram Professional API', status: 'Mock Adapter (Fasa 7)' },
    { id: 'tiktok', name: 'TikTok Business API', status: 'Menunggu Semakan' },
    { id: 'telegram_channel', name: 'Telegram Bot Channel API', status: 'Mock Adapter (Fasa 7)' },
  ];
  const providerStats = providerList.map((p) => {
    const matched = accList.filter((a) => a.provider === p.id);
    return {
      id: p.id,
      name: p.name,
      status: p.status,
      accounts: matched.filter((a) => a.status !== 'disconnected').length,
      expiring: matched.filter((a) => a.status === 'expiring' || a.status === 'revoked').length,
      rateLimit: 'N/A (Mod Mock)',
    };
  });

  return NextResponse.json({
    ok: true,
    emergencyGlobalPause: Boolean((pauseRow?.value as { enabled?: boolean } | null)?.enabled),
    queueSummary,
    failedJobs: list.filter((j) => j.state === 'failed' || j.state === 'unknown_outcome'),
    socialAccountsCount: accList.length,
    providerStats,
    errorLogs: errorLogs || [],
  });
}

export async function POST(request: NextRequest) {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const body = await request.json().catch(() => null);
  const parsed = AdminActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Permintaan tidak sah.' },
      { status: 400 }
    );
  }

  const { supabase, adminId } = admin;
  const { action, enabled, targetId, reason } = parsed.data;
  const requestId = `adm_${Date.now()}`;

  if (action === 'toggle_global_pause') {
    const nextVal = Boolean(enabled);
    await supabase.from('system_settings').upsert({
      key: 'emergency_global_pause',
      value: { enabled: nextVal, reason },
      updated_by: adminId,
      updated_at: new Date().toISOString(),
    });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: requestId,
      action: nextVal ? 'GLOBAL_EMERGENCY_PAUSE_ENABLED' : 'GLOBAL_EMERGENCY_PAUSE_DISABLED',
      target_type: 'system_settings',
      target_id: 'emergency_global_pause',
      after_state: { enabled: nextVal },
      reason,
    });

    return NextResponse.json({ ok: true, emergencyGlobalPause: nextVal });
  }

  if (
    (action === 'pause_workspace_automation' || action === 'resume_workspace_automation') &&
    targetId
  ) {
    const isPause = action === 'pause_workspace_automation';
    await supabase
      .from('workspaces')
      .update({
        automation_status: isPause ? 'paused' : 'active',
        daily_gen_enabled: !isPause,
        updated_at: new Date().toISOString(),
      })
      .eq('id', targetId);

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: requestId,
      action: isPause ? 'PAUSE_WORKSPACE_AUTOMATION' : 'RESUME_WORKSPACE_AUTOMATION',
      target_type: 'workspace',
      target_id: targetId,
      reason,
    });

    return NextResponse.json({ ok: true, workspaceId: targetId, automationStatus: isPause ? 'paused' : 'active' });
  }

  if (action === 'retry_failed_job' && targetId) {
    await supabase
      .from('publish_jobs')
      .update({
        state: 'queued',
        next_attempt_at: new Date().toISOString(),
        last_error_code: null,
        last_error_message: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', targetId)
      .eq('state', 'failed');

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: requestId,
      action: 'RETRY_FAILED_PUBLISH_JOB',
      target_type: 'publish_job',
      target_id: targetId,
      reason,
    });

    return NextResponse.json({ ok: true, jobId: targetId, state: 'queued' });
  }

  return NextResponse.json({ code: 'INVALID_ACTION', message: 'Tindakan admin tidak lengkap.' }, { status: 400 });
}
