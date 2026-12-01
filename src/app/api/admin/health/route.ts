import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/auth/guards';
import { isPaidAiAllowed } from '@/lib/security/hardening';

export async function GET() {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase } = admin;
  const startedAt = Date.now();
  const nowIso = new Date().toISOString();

  const [
    pingRes,
    { count: pendingJobs },
    { count: failedJobs },
    { count: expiredLeases },
    { data: oldestPending },
    { data: tgBots },
    { data: socialAccounts },
    { data: pauseSetting },
    { count: recentIncidents },
  ] = await Promise.all([
    supabase.from('system_settings').select('key').limit(1),
    supabase.from('publish_jobs').select('id', { count: 'exact', head: true }).eq('state', 'queued'),
    supabase.from('publish_jobs').select('id', { count: 'exact', head: true }).in('state', ['failed', 'unknown_outcome']),
    supabase
      .from('publish_jobs')
      .select('id', { count: 'exact', head: true })
      .eq('state', 'leased')
      .lt('lease_until', nowIso),
    supabase
      .from('publish_jobs')
      .select('id, scheduled_at_utc')
      .eq('state', 'queued')
      .order('scheduled_at_utc', { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase.from('telegram_pa_bots').select('id, status, assigned_count, target_capacity'),
    supabase.from('social_accounts').select('id, status'),
    supabase.from('system_settings').select('value').eq('key', 'emergency_global_pause').maybeSingle(),
    supabase.from('incidents').select('id', { count: 'exact', head: true }).is('resolved_at', null),
  ]);

  const dbLatencyMs = Date.now() - startedAt;
  const paidAi = isPaidAiAllowed();

  const activeBots = (tgBots || []).filter((b) => b.status === 'active').length;
  const connectedSocials = (socialAccounts || []).filter((s) => s.status === 'connected').length;
  const expiringOrRevokedSocials = (socialAccounts || []).filter(
    (s) => s.status === 'expiring' || s.status === 'revoked'
  ).length;

  return NextResponse.json({
    ok: true,
    checkedAt: nowIso,
    database: {
      connected: !pingRes.error,
      latencyMs: dbLatencyMs,
      error: pingRes.error ? pingRes.error.message : null,
    },
    api: {
      available: true,
      environment: process.env.NODE_ENV || 'development',
    },
    publishingQueue: {
      pendingJobs: pendingJobs ?? 0,
      failedOrUnknownJobs: failedJobs ?? 0,
      expiredLeases: expiredLeases ?? 0,
      oldestPendingScheduledAt: oldestPending?.scheduled_at_utc || 'N/A',
    },
    scheduler: {
      supabaseCronStatus: 'N/A (Sahkan dalam Supabase Dashboard -> Cron pada Fasa 7)',
      edgeFunctionStatus: 'N/A (dispatch-due-posts sedia untuk deploy pada Fasa 7)',
    },
    telegramPa: {
      totalBots: (tgBots || []).length,
      activeBots,
      mode: process.env.LIVE_TELEGRAM_PA_ENABLED === 'true' ? 'live' : 'mock_adapter',
    },
    socialApis: {
      connectedAccounts: connectedSocials,
      expiringOrRevokedAccounts: expiringOrRevokedSocials,
      mode: 'mock_adapter',
    },
    aiProviders: {
      textProvider: process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes('YOUR_')
        ? 'gemini_free_tier_configured'
        : 'mock_adapter',
      paidAiAllowed: paidAi.allowed,
      paidAiStatusNote: paidAi.reason,
    },
    storage: {
      consumptionBytes: 'N/A (Rujuk Supabase Dashboard -> Storage untuk kuota Free 1 GB)',
    },
    security: {
      emergencyGlobalPause: Boolean((pauseSetting?.value as { enabled?: boolean } | null)?.enabled),
      openIncidents: recentIncidents ?? 0,
      superAdminMfaMode: 'optional_allowlist_enforced',
    },
  });
}
