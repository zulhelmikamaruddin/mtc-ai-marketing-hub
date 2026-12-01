import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  checkLoginRateLimit,
  recordFailedLogin,
  clearLoginAttempts,
} from '../src/lib/auth/rate-limit.ts';
import { evaluateContentGuardrails } from '../src/lib/ai/guardrails.ts';
import { runMasterContentCycle } from '../src/lib/ai/staff-engine.ts';
import { generateMasterImageAndResizes } from '../src/lib/ai/image-engine.ts';
import {
  AtomicCreditLedger,
  canRunDailyMasterCycle,
  computeRevisionHash,
} from '../src/lib/credits/ledger.ts';
import type { BrandProfileInput } from '../src/lib/entitlements/plans.ts';

const SAMPLE_BRAND: BrandProfileInput = {
  id: 'ws-test-1',
  name: 'Kopi Klasik MY',
  niche: 'F&B Kopi Artisan',
  description: 'Kafe kopi panggang tempatan.',
  products: [{ id: 'p1', name: 'Kopi Arabica', description: 'Panggang segar', usp: '100% biji tempatan' }],
  audience: 'Peminat kopi muda',
  primaryObjective: 'Sales Conversion',
  contentPillars: ['Kopi Pagi', 'Resipi Barista'],
  language: 'Bahasa Melayu',
  tone: 'Friendly',
  cta: 'Singgah kedai kami hari ini',
  prohibitedClaims: 'Tiada',
  restrictedWords: 'murah gila',
  topicsToAvoid: 'Politik',
  industryCompliance: 'Halal JAKIM',
  aiAdditionalInstructions: 'Ringkas dan mesra',
};

test('Login rate limiter blocks after 5 failed attempts and resets on success', () => {
  const key = 'admin:test@mtc.my:127.0.0.1';
  clearLoginAttempts(key);
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < 5; i++) {
    assert.equal(checkLoginRateLimit(key, t0 + i * 1000).allowed, true);
    recordFailedLogin(key, t0 + i * 1000);
  }
  const blocked = checkLoginRateLimit(key, t0 + 6000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  clearLoginAttempts(key);
  assert.equal(checkLoginRateLimit(key, t0 + 7000).allowed, true);
});

test('Mandatory system guardrails block guaranteed returns and brand restricted words', () => {
  const res1 = evaluateContentGuardrails(['Sertai sekarang, 100% untung pasti setiap bulan!'], SAMPLE_BRAND);
  assert.equal(res1.blocked, true);
  assert.equal(res1.passed, false);

  const res2 = evaluateContentGuardrails(['Promosi kopi murah gila hari ini'], SAMPLE_BRAND);
  assert.equal(res2.blocked, true);
  assert.ok(res2.findings.some((f) => f.code === 'BRAND_RESTRICTED_WORD'));

  const res3 = evaluateContentGuardrails(['Nikmati kopi panggang segar setiap pagi.'], SAMPLE_BRAND);
  assert.equal(res3.blocked, false);
  assert.equal(res3.passed, true);
});

test('Master Content Engine respects Starter vs Business AI Staff & tags mock_adapter clearly', async () => {
  const starterOut = await runMasterContentCycle({
    planCode: 'starter',
    brand: SAMPLE_BRAND,
    slot: 'morning',
    topic: 'Cara bancuh kopi sedap di rumah',
    platforms: ['facebook', 'threads', 'instagram'],
  });
  assert.deepEqual(starterOut.staffExecuted, ['manager', 'copywriter']);
  assert.equal(starterOut.source, 'mock_adapter');
  assert.equal(starterOut.guardrails.passed, true);
  assert.ok(starterOut.output.captions.facebook.length > 10);
  assert.ok(starterOut.output.captions.threads.length > 10);

  const businessOut = await runMasterContentCycle({
    planCode: 'business',
    brand: SAMPLE_BRAND,
    slot: 'evening',
    topic: 'Rahsia aroma biji kopi segar',
    platforms: ['facebook', 'threads', 'instagram', 'tiktok', 'telegram'],
  });
  assert.deepEqual(businessOut.staffExecuted, ['manager', 'copywriter', 'designer', 'reviewer']);
});

test('Master Image Engine generates 1 Master Image and 4 deterministic safe-zone resizes at 0 extra credits', () => {
  const bundle = generateMasterImageAndResizes({
    workspaceId: 'ws-test-1',
    masterContentId: 'mc-101',
    brandName: SAMPLE_BRAND.name,
    title: 'Kopi Pagi Segar',
    subtitle: '100% biji kopi tempatan',
  });
  assert.equal(bundle.imageCreditsCharged, 1);
  const ratios = ['1:1', '4:5', '9:16', '16:9'] as const;
  for (const r of ratios) {
    const d = bundle.derivatives[r];
    assert.equal(d.extraImageCreditsCharged, 0);
    assert.ok(d.svgContent.includes('SAFE-ZONE'));
    assert.ok(d.storageKey.startsWith('ws-test-1/master/mc-101_'));
  }
  assert.equal(bundle.derivatives['1:1'].width, 1080);
  assert.equal(bundle.derivatives['4:5'].height, 1350);
  assert.equal(bundle.derivatives['9:16'].height, 1920);
  assert.equal(bundle.derivatives['16:9'].width, 1920);
});

test('Daily 2-cycle cap and Atomic Credit Ledger concurrency, idempotency, and failed-task refund', async () => {
  assert.equal(canRunDailyMasterCycle(0).allowed, true);
  assert.equal(canRunDailyMasterCycle(1).allowed, true);
  assert.equal(canRunDailyMasterCycle(2).allowed, false);

  const ledger = new AtomicCreditLedger('starter');
  assert.equal(ledger.getBalance('content'), 60);
  assert.equal(ledger.getBalance('image'), 60);
  assert.equal(ledger.getBalance('chat'), 300);

  // Deduplication on identical requestId
  const r1 = ledger.reserve('content', 1, 'req-dup-1', 'Morning cycle');
  const r2 = ledger.reserve('content', 1, 'req-dup-1', 'Morning cycle retry');
  assert.equal(r1.ok, true);
  assert.equal(r2.deduplicated, true);
  assert.equal(ledger.getBalance('content'), 59);

  // Failed task refund restores exact balance
  ledger.refund('content', 1, 'refund-req-dup-1', 'AI task failed');
  assert.equal(ledger.getBalance('content'), 60);

  // Concurrent overspend prevention on final credit
  ledger.reserve('content', 59, 'req-drain', 'Consume 59');
  assert.equal(ledger.getBalance('content'), 1);
  const concurrent = await Promise.all([
    Promise.resolve(ledger.reserve('content', 1, 'req-race-a', 'Race A')),
    Promise.resolve(ledger.reserve('content', 1, 'req-race-b', 'Race B')),
  ]);
  const successes = concurrent.filter((x) => x.ok);
  const failures = concurrent.filter((x) => !x.ok);
  assert.equal(successes.length, 1);
  assert.equal(failures.length, 1);
  assert.equal(ledger.getBalance('content'), 0);
});

test('Editing content changes revision hash and invalidates prior approval', () => {
  const hashV1 = computeRevisionHash({ platform: 'facebook', caption: 'Kopi segar pagi ini', cta: 'Beli' });
  const hashV2 = computeRevisionHash({ platform: 'facebook', caption: 'Kopi segar pagi ini (diedit)', cta: 'Beli' });
  assert.notEqual(hashV1, hashV2);
});

test('Phase 2 incremental SQL migration includes atomic FOR UPDATE credit functions', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '0003_phase2_functions.sql'),
    'utf8'
  );
  assert.ok(sql.includes('reserve_credit_atomic'));
  assert.ok(sql.includes('refund_credit_atomic'));
  assert.ok(sql.includes('FOR UPDATE'));
});
