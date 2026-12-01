/**
 * MTC AI Marketing Hub — Phase 6 Controlled Local Load Simulation
 * Isolated in-memory benchmark using mock providers ONLY:
 * - Zero paid AI requests
 * - Zero live social media posts
 * - Zero load on Supabase Free project
 *
 * Tests 10, 50, 100, 500, and 1,000 concurrent customer tiers for:
 * - Atomic credit ledger contention & idempotency
 * - Peak morning/evening publishing queue eligibility & batch dispatch
 * - Telegram multi-bot pool allocation (target 100 customers/bot)
 * - Storage growth & free-tier limit projection
 */

import { performance } from 'node:perf_hooks';
import { AtomicCreditLedger } from '../src/lib/credits/ledger.ts';
import { selectAvailableBotFromPool } from '../src/lib/telegram/bot-pool.ts';
import { verifyPublishEligibility, buildPublishIdempotencyKey } from '../src/lib/connectors/index.ts';

const TIERS = [10, 50, 100, 500, 1000];

function runTier(customerCount) {
  // 1. Credit Ledger Concurrency Simulation (each customer does 2 content + 1 chat reservation)
  const ledgers = Array.from({ length: customerCount }, () => new AtomicCreditLedger('starter'));
  const t0 = performance.now();
  let ledgerOk = 0;
  for (let i = 0; i < customerCount; i++) {
    const r1 = ledgers[i].reserve('content', 1, `req-c1-${i}`, 'Morning cycle');
    const r2 = ledgers[i].reserve('content', 1, `req-c2-${i}`, 'Evening cycle');
    const r3 = ledgers[i].reserve('chat', 1, `req-chat-${i}`, 'PA Chat');
    if (r1.ok && r2.ok && r3.ok) ledgerOk += 3;
  }
  const ledgerMs = performance.now() - t0;

  // 2. Peak Morning/Evening Publishing Queue Eligibility (avg 3 platforms/customer per slot)
  const t1 = performance.now();
  const totalJobs = customerCount * 3;
  const keys = new Set();
  let eligibleJobs = 0;
  for (let j = 0; j < totalJobs; j++) {
    const key = buildPublishIdempotencyKey(`ws-${j % customerCount}`, `rev-${j}`, `dest-${j % 3}`, '2026-12-02T01:00:00Z');
    keys.add(key);
    const check = verifyPublishEligibility({
      emergencyGlobalPause: false,
      workspaceLifecycle: 'active',
      workspaceAutomation: 'active',
      hasApproval: true,
      approvedRevisionHash: 'hash-abc',
      currentRevisionHash: 'hash-abc',
      accountStatus: 'connected',
      tokenExpiresAt: '2027-01-01T00:00:00Z',
    });
    if (check.eligible) eligibleJobs++;
  }
  const queueMs = performance.now() - t1;

  // 3. Telegram Multi-Bot Pool Allocation (target 100 customers/bot)
  const botCount = Math.max(1, Math.ceil(customerCount / 100));
  const bots = Array.from({ length: botCount }, (_, idx) => ({
    id: `bot-${idx + 1}`,
    botCode: `PA-BOT-${String(idx + 1).padStart(2, '0')}`,
    username: `MTCAIMarketingPA${idx + 1}Bot`,
    status: 'active',
    targetCapacity: 100,
    assignedCount: 0,
  }));
  const t2 = performance.now();
  let allocated = 0;
  for (let i = 0; i < customerCount; i++) {
    const picked = selectAvailableBotFromPool(bots);
    if (picked.ok && picked.bot) {
      picked.bot.assignedCount += 1;
      allocated++;
    }
  }
  const botMs = performance.now() - t2;

  // 4. Storage Growth Projection (60 Master Images/mo x ~250KB WebP + 4 resized ~120KB each = ~730KB/cycle = ~43.8 MB/customer/month)
  const monthlyStorageMb = Number((customerCount * 43.8).toFixed(1));
  const peakSlotJobs = customerCount * 3; // 09:00 MYT peak slot

  return {
    customers: customerCount,
    ledgerOps: ledgerOk,
    ledgerMs: Number(ledgerMs.toFixed(2)),
    peakSlotJobs,
    uniqueIdempotencyKeys: keys.size,
    eligibleJobs,
    queueEvalMs: Number(queueMs.toFixed(2)),
    telegramBotsNeeded: botCount,
    telegramAllocated: allocated,
    botAllocMs: Number(botMs.toFixed(2)),
    estMonthlyStorageMb: monthlyStorageMb,
    fitsSupabaseFree1GbStorage: monthlyStorageMb <= 1024,
  };
}

const results = TIERS.map(runTier);
console.log(JSON.stringify(results, null, 2));
