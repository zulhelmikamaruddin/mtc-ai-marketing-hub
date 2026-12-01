import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { decryptSecret } from '@/lib/security/crypto';
import {
  checkTelegramRateLimit,
  hashTelegramToken,
  verifyTelegramWebhookSecret,
} from '@/lib/telegram/bot-pool';
import { processTelegramPaInput } from '@/lib/telegram/pa-engine';
import { sendTelegramPaMessage } from '@/lib/telegram/client';
import type { BrandProfileInput, PlanCode } from '@/lib/entitlements/plans';

interface TelegramUpdatePayload {
  update_id?: number;
  message?: {
    text?: string;
    chat?: { id?: number | string; type?: string };
    from?: { id?: number | string };
  };
  callback_query?: {
    id?: string;
    data?: string;
    from?: { id?: number | string };
    message?: { chat?: { id?: number | string; type?: string } };
  };
}

/**
 * Per-Bot Telegram Webhook Ingress (Event-Driven, RM0 Free Tier).
 * Validates X-Telegram-Bot-Api-Secret-Token, deduplicates (bot_id, update_id),
 * rejects group chats, enforces per-bot/per-user rate limits, and syncs approvals to Supabase.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ botId: string }> }
) {
  const { botId } = await context.params;
  const adminDb = createSupabaseAdminClient();
  if (!adminDb) {
    return NextResponse.json(
      { code: 'ADMIN_DB_NOT_CONFIGURED', message: 'SUPABASE_SERVICE_ROLE_KEY diperlukan.' },
      { status: 503 }
    );
  }

  // 1. Lookup bot & verify per-bot webhook secret
  const { data: bot } = await adminDb
    .from('telegram_pa_bots')
    .select('id, username, status, token_ciphertext, webhook_secret_ciphertext')
    .eq('id', botId)
    .maybeSingle();

  if (!bot || bot.status === 'revoked') {
    return NextResponse.json({ code: 'BOT_NOT_FOUND' }, { status: 404 });
  }

  const secretHeader = request.headers.get('x-telegram-bot-api-secret-token');
  let expectedSecret = '';
  try {
    expectedSecret = decryptSecret(bot.webhook_secret_ciphertext);
  } catch {
    return NextResponse.json({ code: 'INVALID_BOT_SECRET_CONFIG' }, { status: 500 });
  }

  if (!verifyTelegramWebhookSecret(secretHeader, expectedSecret)) {
    return NextResponse.json({ code: 'INVALID_WEBHOOK_SECRET' }, { status: 401 });
  }

  const update = (await request.json().catch(() => null)) as TelegramUpdatePayload | null;
  if (!update || typeof update.update_id !== 'number') {
    return NextResponse.json({ code: 'INVALID_UPDATE' }, { status: 400 });
  }

  // 2. Per-bot rate limit (20 updates/sec)
  const botRate = checkTelegramRateLimit(`tg_bot:${bot.id}`, 20, 1000);
  if (!botRate.allowed) {
    return NextResponse.json({ code: 'BOT_RATE_LIMITED' }, { status: 429 });
  }

  // 3. Deduplicate (bot_id, update_id)
  const { error: dedupeErr } = await adminDb.from('telegram_updates').insert({
    bot_id: bot.id,
    update_id: update.update_id,
  });
  if (dedupeErr) {
    return NextResponse.json({ ok: true, deduplicated: true });
  }

  const chat = update.message?.chat || update.callback_query?.message?.chat;
  const fromUser = update.message?.from || update.callback_query?.from;
  if (!chat?.id || !fromUser?.id) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  // 4. Strictly reject group/supergroup/channel chats for private customer data
  if (chat.type !== 'private') {
    return NextResponse.json({ ok: true, rejectedNonPrivateChat: true });
  }

  const chatId = String(chat.id);
  const telegramUserId = String(fromUser.id);

  // Per-user rate limit (20 messages/minute)
  const userRate = checkTelegramRateLimit(`tg_user:${telegramUserId}`, 20, 60_000);
  if (!userRate.allowed) {
    return NextResponse.json({ ok: true, userRateLimited: true });
  }

  // 5. Handle /start <linkToken> secure single-use account binding
  const messageText = update.message?.text?.trim() || '';
  if (messageText.startsWith('/start ')) {
    const rawToken = messageText.slice('/start '.length).trim();
    const tokenHash = hashTelegramToken(rawToken);
    const { data: tok } = await adminDb
      .from('telegram_link_tokens')
      .select('id, owner_id, workspace_id, bot_id, expires_at, used_at')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (!tok || tok.used_at || new Date(tok.expires_at).getTime() < Date.now()) {
      await sendTelegramPaMessage({
        encryptedBotToken: bot.token_ciphertext,
        chatId,
        text: '⚠️ Token pautan tidak sah, telah digunakan, atau tamat tempoh (10 minit). Sila jana pautan baharu di Customer App.',
      });
      return NextResponse.json({ ok: true, linked: false });
    }

    await adminDb
      .from('telegram_link_tokens')
      .update({ used_at: new Date().toISOString() })
      .eq('id', tok.id);

    await adminDb.from('telegram_links').upsert(
      {
        owner_id: tok.owner_id,
        active_workspace_id: tok.workspace_id,
        bot_id: bot.id,
        telegram_user_id: telegramUserId,
        telegram_chat_id: chatId,
        status: 'linked',
        relink_required: false,
        linked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'owner_id' }
    );

    await sendTelegramPaMessage({
      encryptedBotToken: bot.token_ciphertext,
      chatId,
      text: '✅ Akaun MTC AI Marketing Hub anda berjaya dipautkan! Taip /menu untuk melihat semua arahan percuma.',
    });
    return NextResponse.json({ ok: true, linked: true });
  }

  // 6. Verify linked authenticated customer (reject unauthorized Telegram users)
  const { data: link } = await adminDb
    .from('telegram_links')
    .select('owner_id, active_workspace_id, status, relink_required')
    .eq('bot_id', bot.id)
    .eq('telegram_user_id', telegramUserId)
    .eq('status', 'linked')
    .maybeSingle();

  if (!link || link.relink_required) {
    await sendTelegramPaMessage({
      encryptedBotToken: bot.token_ciphertext,
      chatId,
      text: '🔒 Akaun Telegram anda belum dipautkan. Sila buka Customer App → More → AI Marketing PA → Sambungan.',
    });
    return NextResponse.json({ ok: true, unauthorizedUser: true });
  }

  // 7. Handle Inline Approval Callbacks (synchronized directly to Supabase approvals & revisions)
  if (update.callback_query?.data) {
    const [prefix, revisionId] = update.callback_query.data.split(':');
    if ((prefix === 'app' || prefix === 'rej') && revisionId) {
      const { data: rev } = await adminDb
        .from('content_revisions')
        .select('id, master_content_id, content_hash, status')
        .eq('id', revisionId)
        .eq('workspace_id', link.active_workspace_id)
        .maybeSingle();

      if (!rev) {
        return NextResponse.json({ ok: true, revisionNotFound: true });
      }
      if (prefix === 'app' && rev.status === 'BLOCKED') {
        await sendTelegramPaMessage({
          encryptedBotToken: bot.token_ciphertext,
          chatId,
          text: '🛡️ Kandungan disekat oleh Guardrails Keselamatan tidak boleh diluluskan.',
        });
        return NextResponse.json({ ok: true, complianceBlocked: true });
      }

      const decision = prefix === 'app' ? 'approved' : 'rejected';
      await adminDb.from('approvals').insert({
        workspace_id: link.active_workspace_id,
        revision_id: rev.id,
        revision_hash: rev.content_hash,
        approver_id: link.owner_id,
        decision,
        reason: 'Keputusan melalui Telegram AI Marketing PA',
      });
      await adminDb
        .from('content_revisions')
        .update({ status: decision === 'approved' ? 'APPROVED' : 'REJECTED' })
        .eq('id', rev.id);
      await adminDb
        .from('master_contents')
        .update({ status: decision, updated_at: new Date().toISOString() })
        .eq('id', rev.master_content_id);

      await sendTelegramPaMessage({
        encryptedBotToken: bot.token_ciphertext,
        chatId,
        text: decision === 'approved' ? '✅ Kandungan telah DILULUSKAN & disegerakkan ke Customer App.' : '❌ Kandungan telah DITOLAK & disekat daripada penerbitan.',
      });
      return NextResponse.json({ ok: true, decision });
    }
    return NextResponse.json({ ok: true, callbackHandled: true });
  }

  // 8. Handle PA Commands & AI Chat using saved Brand Intelligence Profile
  if (messageText) {
    const [{ data: ws }, { data: bp }, { data: sub }, { data: pauseRow }] = await Promise.all([
      adminDb
        .from('workspaces')
        .select('id, name, automation_status')
        .eq('id', link.active_workspace_id)
        .single(),
      adminDb
        .from('brand_profile_versions')
        .select('*')
        .eq('workspace_id', link.active_workspace_id)
        .eq('is_current', true)
        .limit(1)
        .maybeSingle(),
      adminDb
        .from('subscriptions')
        .select('id, plan_versions(plan_code)')
        .eq('owner_id', link.owner_id)
        .maybeSingle(),
      adminDb
        .from('system_settings')
        .select('value')
        .eq('key', 'emergency_global_pause')
        .maybeSingle(),
    ]);

    const planCode =
      ((sub?.plan_versions as unknown as { plan_code?: PlanCode } | null)?.plan_code) || 'starter';

    const brand: BrandProfileInput = {
      id: link.active_workspace_id,
      name: bp?.brand_name || ws?.name || 'Workspace',
      niche: bp?.niche || '',
      description: bp?.business_description || '',
      products: [],
      audience: bp?.target_audience || '',
      primaryObjective: bp?.primary_objective || '',
      contentPillars: [],
      language: bp?.language || 'Bahasa Melayu',
      tone: bp?.tone || 'Friendly',
      cta: bp?.preferred_cta || '',
      prohibitedClaims: bp?.prohibited_claims || 'Tiada',
      restrictedWords: bp?.restricted_words || 'Tiada',
      topicsToAvoid: bp?.topics_to_avoid || 'Tiada',
      industryCompliance: bp?.industry_compliance || 'Tiada',
      aiAdditionalInstructions: bp?.ai_additional_instructions || 'Tiada',
    };

    const paRes = await processTelegramPaInput({
      text: messageText,
      planCode,
      brand,
      remainingChatCredits: 300,
      pendingApprovalsCount: 0,
      scheduledTodayCount: 0,
      automationPaused: ws?.automation_status === 'paused',
      globalEmergencyPause: Boolean((pauseRow?.value as { enabled?: boolean } | null)?.enabled),
    });

    if (paRes.action === 'pause_workspace' || paRes.action === 'resume_workspace') {
      const isPause = paRes.action === 'pause_workspace';
      await adminDb
        .from('workspaces')
        .update({
          automation_status: isPause ? 'paused' : 'active',
          daily_gen_enabled: !isPause,
          updated_at: new Date().toISOString(),
        })
        .eq('id', link.active_workspace_id);
    }

    await sendTelegramPaMessage({
      encryptedBotToken: bot.token_ciphertext,
      chatId,
      text: paRes.replyText,
    });
  }

  return NextResponse.json({ ok: true });
}
