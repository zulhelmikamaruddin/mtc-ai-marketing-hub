import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateManualPaymentSubmission,
  evaluateSubscriptionAccess,
  computeMonthlyCreditGrant,
  evaluatePlanChange,
  evaluateAgencySharedQuota,
  createPaymentGatewaySession,
} from '../src/lib/billing/subscriptions.ts';
import {
  calculateRevenueAnalytics,
  calculateAiCostAnalytics,
} from '../src/lib/analytics/business-metrics.ts';
import { buildCustomerMarketingAnalytics } from '../src/lib/analytics/marketing-metrics.ts';

test('Phase 5: Manual payment never auto-activates, blocks duplicate refs & blocks sensitive card/bank credentials', () => {
  const existing = new Set(['FPX20261202A1']);

  // Duplicate ref blocked
  const dup = validateManualPaymentSubmission(
    {
      ownerId: 'u1',
      targetPlanCode: 'starter',
      actionType: 'activation',
      amountMyr: 49,
      paymentMethod: 'bank_transfer',
      paymentReference: ' fpx 20261202a1 ',
    },
    existing
  );
  assert.equal(dup.ok, false);

  // Sensitive card number blocked
  const cardLeak = validateManualPaymentSubmission(
    {
      ownerId: 'u1',
      targetPlanCode: 'starter',
      actionType: 'activation',
      amountMyr: 49,
      paymentMethod: 'bank_transfer',
      paymentReference: 'REF9988',
      customerNote: 'Card 4111 1111 1111 1111 CVV 123',
    },
    existing
  );
  assert.equal(cardLeak.ok, false);

  // Valid submission always starts as 'pending'
  const okRes = validateManualPaymentSubmission(
    {
      ownerId: 'u1',
      targetPlanCode: 'business',
      actionType: 'upgrade',
      amountMyr: 99,
      paymentMethod: 'duitnow_qr',
      paymentReference: 'DN20261202B2',
    },
    existing
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.initialStatus, 'pending');
  assert.equal(okRes.normalizedReference, 'DN20261202B2');
});

test('Phase 5: Paid payment gateways are blocked during RM0 development unless explicitly approved', () => {
  const manual = createPaymentGatewaySession('manual_only', 'starter');
  assert.equal(manual.ok, true);
  assert.equal(manual.mode, 'manual_verification');

  const stripe = createPaymentGatewaySession('stripe', 'business');
  assert.equal(stripe.ok, false);
  assert.equal(stripe.mode, 'blocked_unapproved');

  const billplz = createPaymentGatewaySession('billplz', 'agency');
  assert.equal(billplz.ok, false);
});

test('Phase 5: Subscription expiry & customer suspension enforce access restrictions', () => {
  const now = new Date('2026-12-02T12:00:00Z');

  const activeAccess = evaluateSubscriptionAccess(
    {
      id: 'sub1',
      ownerId: 'u1',
      planCode: 'starter',
      planVersion: 1,
      status: 'active',
      currentPeriodStart: '2026-11-15T00:00:00Z',
      currentPeriodEnd: '2026-12-15T00:00:00Z',
    },
    'active',
    now
  );
  assert.equal(activeAccess.canUsePlatform, true);

  const expiredAccess = evaluateSubscriptionAccess(
    {
      id: 'sub2',
      ownerId: 'u2',
      planCode: 'starter',
      planVersion: 1,
      status: 'active',
      currentPeriodStart: '2026-10-01T00:00:00Z',
      currentPeriodEnd: '2026-11-01T00:00:00Z',
    },
    'active',
    now
  );
  assert.equal(expiredAccess.canUsePlatform, false);
  assert.equal(expiredAccess.effectiveStatus, 'expired');

  const suspendedAccess = evaluateSubscriptionAccess(
    {
      id: 'sub1',
      ownerId: 'u1',
      planCode: 'agency',
      planVersion: 1,
      status: 'active',
      currentPeriodStart: '2026-11-15T00:00:00Z',
      currentPeriodEnd: '2026-12-15T00:00:00Z',
    },
    'suspended',
    now
  );
  assert.equal(suspendedAccess.canUsePlatform, false);
  assert.equal(suspendedAccess.effectiveStatus, 'suspended');
});

test('Phase 5: Monthly credit renewal prevents duplicates and preserves existing balances', () => {
  const sub = {
    id: 'sub-1',
    ownerId: 'u1',
    planCode: 'starter' as const,
    planVersion: 1,
    status: 'active' as const,
    currentPeriodStart: '2026-12-01T00:00:00Z',
    currentPeriodEnd: '2026-12-31T00:00:00Z',
    lastCreditGrantPeriod: '2026-11',
  };

  const first = computeMonthlyCreditGrant(sub, { content: 15, image: 10, chat: 50 }, '2026-12');
  assert.equal(first.granted, true);
  assert.equal(first.newBalances.content, 75); // 15 + 60 preserved
  assert.equal(first.newBalances.image, 70);
  assert.equal(first.newBalances.chat, 350);

  const duplicate = computeMonthlyCreditGrant(
    { ...sub, lastCreditGrantPeriod: '2026-12' },
    first.newBalances,
    '2026-12'
  );
  assert.equal(duplicate.granted, false);
  assert.equal(duplicate.newBalances.content, 75);
});

test('Phase 5: Upgrade grants delta without overwriting credits; downgrade warns without silent deletion', () => {
  const up = evaluatePlanChange({
    currentPlanCode: 'starter',
    targetPlanCode: 'business',
    currentBalances: { content: 20, image: 20, chat: 100 },
    connectedSocialCount: 3,
    workspaceCount: 1,
  });
  assert.equal(up.direction, 'upgrade');
  assert.equal(up.creditTopUpDelta.content, 60); // 120 - 60
  assert.equal(up.preservedCredits.content, 80); // 20 + 60

  const down = evaluatePlanChange({
    currentPlanCode: 'agency',
    targetPlanCode: 'starter',
    currentBalances: { content: 200, image: 200, chat: 1000 },
    connectedSocialCount: 8,
    workspaceCount: 3,
  });
  assert.equal(down.direction, 'downgrade');
  assert.equal(down.effectiveTiming, 'next_billing_cycle');
  assert.equal(down.preservedCredits.content, 200);
  assert.equal(down.warnings.length, 2);
});

test('Phase 5: Agency shared quotas aggregate across brands while preserving 2-cycle/brand/day cap', () => {
  const agency = evaluateAgencySharedQuota({
    planCode: 'agency',
    brandUsages: [
      { workspaceId: 'ws-a', brandName: 'Brand A', connectedSocials: 12, contentUsedThisMonth: 100, imageUsedThisMonth: 100, chatUsedThisMonth: 400, todayCycles: 2 },
      { workspaceId: 'ws-b', brandName: 'Brand B', connectedSocials: 8, contentUsedThisMonth: 50, imageUsedThisMonth: 50, chatUsedThisMonth: 250, todayCycles: 1 },
    ],
  });
  assert.equal(agency.multiBrandAllowed, true);
  assert.equal(agency.sharedTotals.socials.used, 20);
  assert.equal(agency.sharedTotals.socials.remaining, 30);
  assert.equal(agency.sharedTotals.content.remaining, 350);
  assert.deepEqual(agency.perBrandDailyCapExceeded, ['ws-a']);
});

test('Phase 5: Revenue analytics separates MRR/ARR from actual collected payments and tracks refunds', () => {
  const now = new Date('2026-12-02T10:00:00Z');
  const rev = calculateRevenueAnalytics(
    [
      { id: 's1', ownerId: 'u1', planCode: 'starter', priceMyr: 49, status: 'active', createdAt: '2026-12-01T00:00:00Z', currentPeriodEnd: '2027-01-01T00:00:00Z' },
      { id: 's2', ownerId: 'u2', planCode: 'agency', priceMyr: 299, status: 'active', createdAt: '2026-11-10T00:00:00Z', currentPeriodEnd: '2026-12-10T00:00:00Z' },
      { id: 's3', ownerId: 'u3', planCode: 'business', priceMyr: 99, status: 'cancelled', createdAt: '2026-10-01T00:00:00Z', currentPeriodEnd: '2026-11-01T00:00:00Z' },
    ],
    [
      { id: 'p1', ownerId: 'u1', planCode: 'starter', actionType: 'activation', amountMyr: 49, status: 'approved', createdAt: '2026-12-02T01:00:00Z', reviewedAt: '2026-12-02T02:00:00Z' },
      { id: 'p2', ownerId: 'u2', planCode: 'agency', actionType: 'renewal', amountMyr: 299, status: 'pending', createdAt: '2026-12-02T03:00:00Z' },
      { id: 'p3', ownerId: 'u3', planCode: 'business', actionType: 'activation', amountMyr: 99, status: 'refunded', createdAt: '2026-11-01T01:00:00Z' },
    ],
    now
  );

  assert.equal(rev.recurring.mrrMyr, 348);
  assert.equal(rev.recurring.arrMyr, 4176); // 12 x MRR
  assert.equal(rev.collected.actualCollectedMyr, 49); // strictly separated from MRR
  assert.equal(rev.collected.pendingCount, 1);
  assert.equal(rev.collected.pendingAmountMyr, 299);
  assert.equal(rev.collected.refundedAmountMyr, 99);
  assert.equal(rev.lifecycle.cancelledCount, 1);
});

test('Phase 5: AI cost analytics distinguishes actual vs estimated costs and fires budget alerts', () => {
  const now = new Date('2026-12-02T10:00:00Z');
  const ai = calculateAiCostAnalytics(
    [
      { workspaceId: 'ws1', planCode: 'business', roleCode: 'copywriter', modelName: 'gemini-2.0-flash', inputTokens: 1200, outputTokens: 600, imageCalls: 0, estimatedCostMyr: 1.5, actualCostMyr: null, costBasis: 'estimated', createdAt: '2026-12-02T08:00:00Z' },
      { workspaceId: 'ws1', planCode: 'business', roleCode: 'designer', modelName: 'mock_adapter', inputTokens: 0, outputTokens: 0, imageCalls: 1, estimatedCostMyr: 0, actualCostMyr: null, costBasis: 'mock_zero', createdAt: '2026-12-02T08:01:00Z' },
    ],
    [{ category: 'infrastructure', providerName: 'Supabase Free + Vercel Free', costBasis: 'actual', amountMyr: 0 }],
    99,
    { dailyCapMyr: 1.5, monthlyCapMyr: 100, alertThresholdPct: 80 },
    now
  );

  assert.equal(ai.costs.actualAiCostMyr, null);
  assert.equal(ai.costs.estimatedAiCostMyr, 1.5);
  assert.equal(ai.costs.infrastructureCostMyr, 0);
  assert.equal(ai.margin.contributionProfitMyr, 97.5);
  assert.equal(ai.budgetControls.alerts.length, 1);
});

test('Phase 5: Customer marketing analytics returns strict N/A when platform metrics are unavailable', () => {
  const empty = buildCustomerMarketingAnalytics('weekly', [], [
    { id: 'j1', platform: 'facebook_page', accountDisplayName: 'MTC Page', state: 'published' },
  ]);
  assert.equal(empty.totals.views, null);
  assert.equal(empty.totals.reach, null);
  assert.equal(empty.totals.engagementRatePct, null);
  assert.equal(empty.totals.engagementDenominator, 'N/A');
  assert.equal(empty.totals.publishedPosts, 1);

  const actual = buildCustomerMarketingAnalytics(
    'weekly',
    [
      { publishJobId: 'j1', platform: 'facebook_page', windowLabel: '7d', metricName: 'reach', metricValue: 1000, availability: 'available', capturedAt: '2026-12-02T00:00:00Z' },
      { publishJobId: 'j1', platform: 'facebook_page', windowLabel: '7d', metricName: 'engagement', metricValue: 50, availability: 'available', capturedAt: '2026-12-02T00:00:00Z' },
    ],
    [{ id: 'j1', platform: 'facebook_page', accountDisplayName: 'MTC Page', state: 'published' }]
  );
  assert.equal(actual.totals.reach, 1000);
  assert.equal(actual.totals.engagementRatePct, 5);
  assert.equal(actual.totals.engagementDenominator, 'reach');
});
