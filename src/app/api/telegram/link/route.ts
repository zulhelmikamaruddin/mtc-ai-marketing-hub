import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireCustomerSession } from '@/lib/auth/guards';
import { PLAN_CATALOG } from '@/lib/entitlements/plans';
import { generateLinkingToken } from '@/lib/telegram/bot-pool';

const PatchPaSchema = z.object({
  action: z.enum(['update_persona', 'update_notifications', 'switch_brand']),
  nickname: z.string().min(2).max(60).optional(),
  language: z.string().min(2).max(80).optional(),
  personality: z.string().min(2).max(80).optional(),
  greeting: z.string().min(2).max(160).optional(),
  morningBriefingTime: z.string().max(10).optional(),
  dailyReportTime: z.string().max(10).optional(),
  nonCriticalEnabled: z.boolean().optional(),
  activeWorkspaceId: z.string().uuid().optional(),
});

export async function GET() {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;

  const [{ data: link }, { data: paPref }, { data: notifPref }, { data: workspaces }] =
    await Promise.all([
      supabase
        .from('telegram_links')
        .select('id, active_workspace_id, bot_id, status, relink_required, linked_at, telegram_pa_bots(bot_code, username, status)')
        .eq('owner_id', customer.userId)
        .maybeSingle(),
      supabase
        .from('pa_preferences')
        .select('nickname, language, personality, greeting')
        .eq('workspace_id', customer.workspaceId)
        .maybeSingle(),
      supabase
        .from('notification_preferences')
        .select('morning_briefing_time, daily_report_time, channels, non_critical_enabled')
        .eq('workspace_id', customer.workspaceId)
        .maybeSingle(),
      supabase
        .from('workspaces')
        .select('id, workspace_code, name')
        .eq('owner_id', customer.userId)
        .eq('lifecycle_status', 'active'),
    ]);

  return NextResponse.json({
    ok: true,
    workspaceId: customer.workspaceId,
    planCode: customer.planCode,
    multiBrandEnabled: PLAN_CATALOG[customer.planCode].multiBrand,
    link: link || null,
    paPreferences: paPref || {
      nickname: 'AI Marketing PA',
      language: 'Bahasa Melayu (Santai Profesional)',
      personality: 'Proaktif & Ringkas',
      greeting: 'Selamat pagi Boss! 👋',
    },
    notificationPreferences: notifPref || {
      morning_briefing_time: '07:00',
      daily_report_time: '23:00',
      channels: { in_app: true, telegram: true },
      non_critical_enabled: true,
    },
    availableWorkspaces: workspaces || [],
  });
}

/**
 * Generates a single-use 10-minute linking token (hashed in DB) and Telegram deep link.
 */
export async function POST() {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;

  // Check if customer already has a sticky bot assignment
  const { data: existingLink } = await supabase
    .from('telegram_links')
    .select('bot_id, telegram_pa_bots(id, username, status)')
    .eq('owner_id', customer.userId)
    .maybeSingle();

  let botId: string | null = existingLink?.bot_id ?? null;
  let botUsername = '@MTCAIMarketingPABot';

  if (existingLink?.telegram_pa_bots) {
    const botMeta = existingLink.telegram_pa_bots as unknown as { username?: string };
    if (botMeta.username) botUsername = botMeta.username;
  } else {
    // Allocate healthiest available bot from pool atomically
    const { data: allocated } = await supabase.rpc('allocate_telegram_pa_bot');
    const first = Array.isArray(allocated) ? allocated[0] : null;
    if (first?.bot_id) {
      botId = first.bot_id;
      botUsername = first.username;
    }
  }

  const generated = generateLinkingToken({
    ownerId: customer.userId,
    workspaceId: customer.workspaceId,
    botId: botId || 'staging-default-bot',
    botUsername,
  });

  if (botId) {
    await supabase.from('telegram_link_tokens').insert({
      owner_id: customer.userId,
      workspace_id: customer.workspaceId,
      bot_id: botId,
      token_hash: generated.tokenHash,
      expires_at: generated.expiresAtIso,
    });
  }

  return NextResponse.json({
    ok: true,
    botUsername,
    poolAllocated: Boolean(botId),
    deepLinkUrl: generated.deepLinkUrl,
    expiresAt: generated.expiresAtIso,
    note: botId
      ? 'Buka pautan ini di Telegram dan tekan Start dalam masa 10 minit.'
      : 'Tiada bot aktif dalam bot pool lagi — Super Admin perlu mendaftar bot PA dahulu (mod staging).',
  });
}

export async function PATCH(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const body = await request.json().catch(() => null);
  const parsed = PatchPaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'Data tidak sah.' }, { status: 400 });
  }

  const { supabase, data: customer } = session;
  const payload = parsed.data;

  if (payload.action === 'update_persona') {
    await supabase.from('pa_preferences').upsert(
      {
        workspace_id: customer.workspaceId,
        nickname: payload.nickname || 'AI Marketing PA',
        language: payload.language || 'Bahasa Melayu (Santai Profesional)',
        personality: payload.personality || 'Proaktif & Ringkas',
        greeting: payload.greeting || 'Selamat pagi Boss! 👋',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'workspace_id' }
    );
    return NextResponse.json({ ok: true, updated: 'pa_preferences' });
  }

  if (payload.action === 'update_notifications') {
    await supabase.from('notification_preferences').upsert(
      {
        workspace_id: customer.workspaceId,
        morning_briefing_time: payload.morningBriefingTime || '07:00',
        daily_report_time: payload.dailyReportTime || '23:00',
        non_critical_enabled: payload.nonCriticalEnabled ?? true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'workspace_id' }
    );
    return NextResponse.json({ ok: true, updated: 'notification_preferences' });
  }

  if (payload.action === 'switch_brand' && payload.activeWorkspaceId) {
    if (!PLAN_CATALOG[customer.planCode].multiBrand) {
      return NextResponse.json(
        { code: 'AGENCY_REQUIRED', message: 'Penukaran jenama multi-brand hanya untuk pelan Agency RM299.' },
        { status: 403 }
      );
    }

    // Verify requested workspace strictly belongs to this authenticated owner
    const { data: targetWs } = await supabase
      .from('workspaces')
      .select('id, name')
      .eq('id', payload.activeWorkspaceId)
      .eq('owner_id', customer.userId)
      .eq('lifecycle_status', 'active')
      .maybeSingle();

    if (!targetWs) {
      return NextResponse.json(
        { code: 'FORBIDDEN_WORKSPACE', message: 'Workspace tidak sah atau bukan milik anda.' },
        { status: 403 }
      );
    }

    await supabase
      .from('telegram_links')
      .update({ active_workspace_id: targetWs.id, updated_at: new Date().toISOString() })
      .eq('owner_id', customer.userId);

    return NextResponse.json({ ok: true, activeWorkspaceId: targetWs.id, activeWorkspaceName: targetWs.name });
  }

  return NextResponse.json({ code: 'INVALID_ACTION', message: 'Tindakan tidak lengkap.' }, { status: 400 });
}

export async function DELETE() {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;

  await supabase
    .from('telegram_links')
    .update({ status: 'disconnected', updated_at: new Date().toISOString() })
    .eq('owner_id', customer.userId);

  // Expire any unused link tokens
  await supabase
    .from('telegram_link_tokens')
    .update({ used_at: new Date().toISOString() })
    .eq('owner_id', customer.userId)
    .is('used_at', null);

  return NextResponse.json({ ok: true, status: 'disconnected' });
}
