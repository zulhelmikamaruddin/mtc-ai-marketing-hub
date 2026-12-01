import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { encryptSecret, decryptSecret } from '../src/lib/security/crypto.ts';
import {
  buildPublishIdempotencyKey,
  checkTokenHealth,
  computeRetryBackoffSeconds,
  dispatchToConnector,
  getProviderCapabilities,
  verifyPublishEligibility,
} from '../src/lib/connectors/index.ts';
import { getAiProviderCapabilities } from '../src/lib/ai/provider.ts';

test('AES-256-GCM token encryption round-trips safely with unique IVs', () => {
  const token = 'EAAB_test_oauth_secret_token_12345';
  const c1 = encryptSecret(token);
  const c2 = encryptSecret(token);
  assert.notEqual(c1, token);
  assert.notEqual(c1, c2);
  assert.equal(decryptSecret(c1), token);
  assert.equal(decryptSecret(c2), token);
  assert.throws(() => decryptSecret('invalid_format'));
});

test('Official social provider capabilities isolate FB Personal & Group as manual-only', () => {
  assert.equal(getProviderCapabilities('threads').supportsAutoPublish, true);
  assert.equal(getProviderCapabilities('facebook_page').supportsAutoPublish, true);
  assert.equal(getProviderCapabilities('instagram_pro').supportsAutoPublish, true);
  assert.equal(getProviderCapabilities('tiktok').requiresAppReview, true);
  assert.equal(getProviderCapabilities('telegram_channel').supportsOAuth, false);
  assert.equal(getProviderCapabilities('fb_personal_manual').isManualOnly, true);
  assert.equal(getProviderCapabilities('fb_personal_manual').supportsAutoPublish, false);
  assert.equal(getProviderCapabilities('fb_group_manual').isManualOnly, true);
});

test('Token health detection classifies connected, expiring, and expired tokens accurately', () => {
  const now = Date.now();
  const in30Days = new Date(now + 30 * 86400_000).toISOString();
  const in3Days = new Date(now + 3 * 86400_000).toISOString();
  const past = new Date(now - 60_000).toISOString();
  assert.equal(checkTokenHealth(in30Days, now), 'connected');
  assert.equal(checkTokenHealth(in3Days, now), 'expiring');
  assert.equal(checkTokenHealth(past, now), 'expired');
});

test('Pre-dispatch eligibility blocks Emergency Pause, unapproved, edited hash, expired token & suspended workspace', () => {
  const futureToken = new Date(Date.now() + 30 * 86400_000).toISOString();
  const validBase = {
    globalEmergencyPause: false,
    workspaceLifecycleStatus: 'active' as const,
    revisionStatus: 'APPROVED',
    approvalDecision: 'approved',
    approvalRevisionHash: 'hash_v1',
    currentRevisionHash: 'hash_v1',
    accountStatus: 'connected',
    tokenExpiresAt: futureToken,
    provider: 'threads' as const,
  };

  assert.equal(verifyPublishEligibility(validBase).eligible, true);
  assert.equal(verifyPublishEligibility({ ...validBase, globalEmergencyPause: true }).reasonCode, 'GLOBAL_EMERGENCY_PAUSE');
  assert.equal(verifyPublishEligibility({ ...validBase, workspaceLifecycleStatus: 'suspended' }).reasonCode, 'WORKSPACE_SUSPENDED');
  assert.equal(verifyPublishEligibility({ ...validBase, revisionStatus: 'DRAFT' }).reasonCode, 'UNAPPROVED_REVISION');
  assert.equal(verifyPublishEligibility({ ...validBase, approvalDecision: 'rejected' }).reasonCode, 'MISSING_OWNER_APPROVAL');
  assert.equal(verifyPublishEligibility({ ...validBase, currentRevisionHash: 'hash_v2_edited' }).reasonCode, 'OUTDATED_APPROVAL_HASH');
  assert.equal(
    verifyPublishEligibility({ ...validBase, tokenExpiresAt: new Date(Date.now() - 1000).toISOString() }).reasonCode,
    'TOKEN_EXPIRED'
  );
  assert.equal(verifyPublishEligibility({ ...validBase, provider: 'fb_group_manual' }).reasonCode, 'MANUAL_TASK_ONLY');
});

test('Idempotency key prevents duplicate publishing and retry backoff respects Retry-After', () => {
  const k1 = buildPublishIdempotencyKey('dest-1', 'rev-1', '2026-12-02T01:00:00Z');
  const k2 = buildPublishIdempotencyKey('dest-1', 'rev-1', '2026-12-02T01:00:00Z');
  const k3 = buildPublishIdempotencyKey('dest-1', 'rev-1', '2026-12-02T12:00:00Z');
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);

  assert.equal(computeRetryBackoffSeconds(1), 30);
  assert.equal(computeRetryBackoffSeconds(2), 120);
  assert.equal(computeRetryBackoffSeconds(3), 300);
  assert.equal(computeRetryBackoffSeconds(1, 90), 90);
});

test('Connector dispatch stays on mock_adapter and handles ambiguous/transient/manual outcomes', async () => {
  const ok = await dispatchToConnector({ provider: 'threads', idempotencyKey: 'idem_12345678', caption: 'Hello' });
  assert.equal(ok.outcome, 'success');
  assert.equal(ok.adapterMode, 'mock_adapter');
  assert.ok(ok.externalPostId?.startsWith('mock_threads_'));

  const amb = await dispatchToConnector({
    provider: 'threads',
    idempotencyKey: 'idem_12345678',
    caption: 'Hello',
    simulateOutcome: 'ambiguous',
  });
  assert.equal(amb.outcome, 'ambiguous');

  const manual = await dispatchToConnector({
    provider: 'fb_personal_manual',
    idempotencyKey: 'idem_12345678',
    caption: 'Hello',
  });
  assert.equal(manual.outcome, 'unsupported');
});

test('AI Provider separates Gemini text from paid image generation capability', () => {
  const caps = getAiProviderCapabilities();
  assert.equal(caps.textGeneration.freeTierEligible, true);
  assert.equal(caps.imageGeneration.freeTierEligible, false);
  assert.equal(caps.imageGeneration.mode, 'mock_adapter');
});

test('Phase 3 SQL migration implements SKIP LOCKED job claiming, Emergency Pause check & error logs RLS', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '0004_phase3_publishing.sql'),
    'utf8'
  );
  assert.ok(sql.includes('claim_due_publish_jobs'));
  assert.ok(sql.includes('FOR UPDATE OF pj SKIP LOCKED'));
  assert.ok(sql.includes('emergency_global_pause'));
  assert.ok(sql.includes('ALTER TABLE public.social_api_error_logs ENABLE ROW LEVEL SECURITY;'));
});
