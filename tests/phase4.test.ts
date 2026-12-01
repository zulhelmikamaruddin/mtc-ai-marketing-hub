import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildNotificationIdempotencyKey,
  checkTelegramRateLimit,
  clearTelegramRateLimits,
  DEFAULT_BOT_TARGET_CAPACITY,
  generateLinkingToken,
  selectAvailableBotFromPool,
  validateLinkingTokenRecord,
  verifyTelegramWebhookSecret,
} from '../src/lib/telegram/bot-pool.ts';
import {
  buildAutomatedNotificationText,
  buildTelegramApprovalNotification,
  processTelegramPaInput,
} from '../src/lib/telegram/pa-engine.ts';
import { sendTelegramPaMessage } from '../src/lib/telegram/client.ts';
import type { BrandProfileInput } from '../src/lib/entitlements/plans.ts';

const BRAND: BrandProfileInput = {
  id: 'ws-p4-1',
  name: 'Nura Beauty HQ',
  niche: 'Kosmetik & Penjagaan Kulit',
  description: 'Produk penjagaan kulit semula jadi Malaysia.',
  products: [{ id: 'p1', name: 'Serum Vitamin C', description: 'Mencerahkan kulit', usp: 'Lulus KKM' }],
  audience: 'Wanita bekerjaya 22-40 tahun',
  primaryObjective: 'Lead Generation',
  contentPillars: ['Tips Kulit Sihat', 'Review Pelanggan'],
  language: 'Bahasa Melayu',
  tone: 'Friendly',
  cta: 'Klik WhatsApp untuk konsultasi percuma',
  prohibitedClaims: 'Tiada jaminan putih dalam 1 hari',
  restrictedWords: 'putih sekelip mata',
  topicsToAvoid: 'Politik',
  industryCompliance: 'Garis panduan NPRA / KKM',
  aiAdditionalInstructions: 'Guna nada mesra dan beretika',
};

test('Telegram linking token generates 10-min hashed deep link and rejects expired/reused tokens', () => {
  const t0 = 1_700_000_000_000;
  const tok = generateLinkingToken({
    ownerId: 'owner-1',
    workspaceId: 'ws-1',
    botId: 'bot-1',
    botUsername: '@MTCAIMarketingPABot',
    nowMs: t0,
  });

  assert.ok(tok.deepLinkUrl.startsWith('https://t.me/MTCAIMarketingPABot?start=mtc_'));
  assert.equal(tok.expiresAtMs - t0, 10 * 60 * 1000);

  const record = {
    ownerId: 'owner-1',
    workspaceId: 'ws-1',
    botId: 'bot-1',
    tokenHash: tok.tokenHash,
    expiresAtMs: tok.expiresAtMs,
    usedAtMs: null as number | null,
  };

  assert.equal(validateLinkingTokenRecord(record, tok.rawToken, t0 + 60_000).valid, true);
  assert.equal(validateLinkingTokenRecord(record, 'wrong_token', t0 + 60_000).reason, 'HASH_MISMATCH');
  assert.equal(validateLinkingTokenRecord(record, tok.rawToken, t0 + 11 * 60_000).reason, 'EXPIRED');
  assert.equal(
    validateLinkingTokenRecord({ ...record, usedAtMs: t0 + 30_000 }, tok.rawToken, t0 + 60_000).reason,
    'ALREADY_USED'
  );
});

test('Bot pool selects healthiest active bot with lowest load and detects full pool', () => {
  assert.equal(DEFAULT_BOT_TARGET_CAPACITY, 100);
  const picked = selectAvailableBotFromPool([
    { id: 'b1', botCode: 'BOT-01', username: '@Bot1', status: 'active', targetCapacity: 100, assignedCount: 88 },
    { id: 'b2', botCode: 'BOT-02', username: '@Bot2', status: 'paused', targetCapacity: 100, assignedCount: 10 },
    { id: 'b3', botCode: 'BOT-03', username: '@Bot3', status: 'active', targetCapacity: 100, assignedCount: 42 },
  ]);
  assert.equal(picked.ok, true);
  assert.equal(picked.bot?.id, 'b3');

  const full = selectAvailableBotFromPool([
    { id: 'b1', botCode: 'BOT-01', username: '@Bot1', status: 'active', targetCapacity: 100, assignedCount: 100 },
    { id: 'b2', botCode: 'BOT-02', username: '@Bot2', status: 'paused', targetCapacity: 100, assignedCount: 20 },
  ]);
  assert.equal(full.ok, false);
  assert.equal(full.poolFull, true);
});

test('Webhook secret verification, notification deduplication, and per-user/per-bot rate limits', () => {
  assert.equal(verifyTelegramWebhookSecret('my_secret_123', 'my_secret_123'), true);
  assert.equal(verifyTelegramWebhookSecret('wrong_secret', 'my_secret_123'), false);
  assert.equal(verifyTelegramWebhookSecret(null, 'my_secret_123'), false);

  const k1 = buildNotificationIdempotencyKey('ws-1', 'morning_approval', '2026-12-02');
  const k2 = buildNotificationIdempotencyKey('ws-1', 'morning_approval', '2026-12-02');
  const k3 = buildNotificationIdempotencyKey('ws-1', 'evening_approval', '2026-12-02');
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);

  clearTelegramRateLimits();
  const now = 1_700_000_000_000;
  assert.equal(checkTelegramRateLimit('tg_user:99', 2, 60_000, now).allowed, true);
  assert.equal(checkTelegramRateLimit('tg_user:99', 2, 60_000, now + 100).allowed, true);
  assert.equal(checkTelegramRateLimit('tg_user:99', 2, 60_000, now + 200).allowed, false);
});

test('Telegram approval notification includes all 5 inline actions and automated reports preserve N/A', () => {
  const msg = buildTelegramApprovalNotification({
    slotLabel: 'Slot Pagi',
    brandName: BRAND.name,
    masterTopic: '3 Cara Jaga Kulit Kering',
    platforms: ['Facebook', 'Threads', 'Instagram'],
    captionPreview: 'Jaga kelembapan kulit setiap pagi dengan Serum Vitamin C...',
    scheduledTimeMyt: '09:00 MYT',
    revisionId: 'rev-123',
    appBaseUrl: 'https://mtchub.vercel.app',
  });
  const allButtons = msg.replyMarkup.inline_keyboard.flat().map((b) => b.text);
  assert.ok(allButtons.some((t) => t.includes('Approve')));
  assert.ok(allButtons.some((t) => t.includes('Reject')));
  assert.ok(allButtons.some((t) => t.includes('Edit Content')));
  assert.ok(allButtons.some((t) => t.includes('View Captions')));
  assert.ok(allButtons.some((t) => t.includes('Open Customer App')));

  const report = buildAutomatedNotificationText({
    type: 'daily_summary',
    brandName: BRAND.name,
    dataSource: 'simulated_staging',
    metrics: { publishedCount: 2, pendingApprovalCount: 1, failedCount: 0, remainingChatCredits: 250, views: null, engagement: null },
  });
  assert.ok(report.includes('SIMULASI / STAGING'));
  assert.ok(report.includes('Views: N/A'));
});

test('PA Engine keeps deterministic commands free at 0 credits, enforces guardrails & charges 1 credit for AI chat', async () => {
  const freeCmd = await processTelegramPaInput({
    text: '/today',
    planCode: 'starter',
    brand: BRAND,
    remainingChatCredits: 0,
    pendingApprovalsCount: 2,
    scheduledTodayCount: 1,
    automationPaused: false,
    globalEmergencyPause: false,
  });
  assert.equal(freeCmd.creditsCharged, 0);
  assert.ok(freeCmd.replyText.includes('2'));

  const pauseCmd = await processTelegramPaInput({
    text: '/pause',
    planCode: 'business',
    brand: BRAND,
    remainingChatCredits: 0,
    pendingApprovalsCount: 0,
    scheduledTodayCount: 0,
    automationPaused: false,
    globalEmergencyPause: false,
  });
  assert.equal(pauseCmd.action, 'pause_workspace');
  assert.equal(pauseCmd.creditsCharged, 0);

  const zeroAi = await processTelegramPaInput({
    text: 'Bagi idea konten esok',
    planCode: 'starter',
    brand: BRAND,
    remainingChatCredits: 0,
    pendingApprovalsCount: 0,
    scheduledTodayCount: 0,
    automationPaused: false,
    globalEmergencyPause: false,
  });
  assert.equal(zeroAi.creditsCharged, 0);
  assert.ok(zeroAi.replyText.includes('habis (0)'));

  const blockedAi = await processTelegramPaInput({
    text: 'Tulis iklan putih sekelip mata dan 100% untung pasti',
    planCode: 'starter',
    brand: BRAND,
    remainingChatCredits: 100,
    pendingApprovalsCount: 0,
    scheduledTodayCount: 0,
    automationPaused: false,
    globalEmergencyPause: false,
  });
  assert.equal(blockedAi.creditsCharged, 0);
  assert.ok(blockedAi.replyText.includes('Guardrails'));

  const validAi = await processTelegramPaInput({
    text: 'Cadangkan sudut kapsyen untuk Serum Vitamin C',
    planCode: 'agency',
    brand: BRAND,
    remainingChatCredits: 100,
    pendingApprovalsCount: 0,
    scheduledTodayCount: 0,
    automationPaused: false,
    globalEmergencyPause: false,
  });
  assert.equal(validAi.creditsCharged, 1);
  assert.equal(validAi.aiSource, 'mock_adapter');
});

test('Telegram client defaults to mock_adapter and Phase 4 SQL migration enforces RLS & atomic bot pool allocation', async () => {
  const sendRes = await sendTelegramPaMessage({ chatId: '123456789', text: 'Test' });
  assert.equal(sendRes.ok, true);
  assert.equal(sendRes.adapterMode, 'mock_adapter');

  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '0005_phase4_telegram_pa.sql'),
    'utf8'
  );
  assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.telegram_outbound_queue'));
  assert.ok(sql.includes('ALTER TABLE public.telegram_outbound_queue ENABLE ROW LEVEL SECURITY;'));
  assert.ok(sql.includes('ALTER TABLE public.telegram_bot_error_logs ENABLE ROW LEVEL SECURITY;'));
  assert.ok(sql.includes('allocate_telegram_pa_bot'));
  assert.ok(sql.includes('FOR UPDATE SKIP LOCKED'));
});
