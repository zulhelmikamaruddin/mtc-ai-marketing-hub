/**
 * MTC AI Marketing Hub — Phase 5 Revenue, Billing & AI Cost Analytics Engine
 * Strictly distinguishes:
 * - Recurring revenue (MRR / ARR = 12 x MRR) vs Actual collected payments
 * - Actual provider costs vs Estimated costs vs Mock RM0 costs
 * Zero fabricated revenue or cost data.
 */

import { PLAN_CATALOG, type PlanCode } from '../entitlements/plans.ts';

export interface SubscriptionAnalyticsRow {
  id: string;
  ownerId: string;
  planCode: PlanCode;
  priceMyr: number;
  status: 'trial' | 'active' | 'past_due' | 'cancelled' | 'expired' | 'suspended';
  createdAt: string;
  currentPeriodEnd: string;
}

export interface PaymentRecordRow {
  id: string;
  ownerId: string;
  planCode: PlanCode;
  actionType: 'activation' | 'renewal' | 'upgrade' | 'downgrade';
  amountMyr: number;
  status: 'pending' | 'approved' | 'rejected' | 'refunded';
  createdAt: string;
  reviewedAt?: string | null;
}

export interface AiRunAnalyticsRow {
  workspaceId: string;
  ownerId?: string;
  planCode?: PlanCode;
  roleCode: string;
  modelName: string;
  inputTokens: number;
  outputTokens: number;
  imageCalls: number;
  estimatedCostMyr: number;
  actualCostMyr: number | null;
  costBasis: 'actual' | 'estimated' | 'mock_zero';
  createdAt: string;
}

export interface CostLedgerRow {
  category: 'ai_provider' | 'infrastructure' | 'payment_fee' | 'other';
  providerName: string;
  costBasis: 'actual' | 'estimated';
  amountMyr: number;
}

export function calculateRevenueAnalytics(
  subscriptions: SubscriptionAnalyticsRow[],
  payments: PaymentRecordRow[],
  now: Date = new Date()
) {
  const activePaid = subscriptions.filter((s) => s.status === 'active');
  const mrrMyr = Number(activePaid.reduce((sum, s) => sum + Number(s.priceMyr || 0), 0).toFixed(2));
  const arrMyr = Number((mrrMyr * 12).toFixed(2));

  const approvedPayments = payments.filter((p) => p.status === 'approved');
  const pendingPayments = payments.filter((p) => p.status === 'pending');
  const refundedPayments = payments.filter((p) => p.status === 'refunded');

  const actualCollectedMyr = Number(
    approvedPayments.reduce((sum, p) => sum + Number(p.amountMyr || 0), 0).toFixed(2)
  );
  const pendingAmountMyr = Number(
    pendingPayments.reduce((sum, p) => sum + Number(p.amountMyr || 0), 0).toFixed(2)
  );
  const refundedAmountMyr = Number(
    refundedPayments.reduce((sum, p) => sum + Number(p.amountMyr || 0), 0).toFixed(2)
  );
  const netCollectedMyr = Number((actualCollectedMyr - refundedAmountMyr).toFixed(2));

  const monthPrefix = now.toISOString().slice(0, 7); // YYYY-MM
  const dayPrefix = now.toISOString().slice(0, 10); // YYYY-MM-DD
  const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  const dailyCollectedMyr = Number(
    approvedPayments
      .filter((p) => (p.reviewedAt || p.createdAt).startsWith(dayPrefix))
      .reduce((s, p) => s + Number(p.amountMyr || 0), 0)
      .toFixed(2)
  );
  const weeklyCollectedMyr = Number(
    approvedPayments
      .filter((p) => new Date(p.reviewedAt || p.createdAt).getTime() >= sevenDaysAgo)
      .reduce((s, p) => s + Number(p.amountMyr || 0), 0)
      .toFixed(2)
  );
  const monthlyCollectedMyr = Number(
    approvedPayments
      .filter((p) => (p.reviewedAt || p.createdAt).startsWith(monthPrefix))
      .reduce((s, p) => s + Number(p.amountMyr || 0), 0)
      .toFixed(2)
  );

  const newSubscribersThisMonth = subscriptions.filter(
    (s) => s.status === 'active' && s.createdAt.startsWith(monthPrefix)
  ).length;
  const renewalsCount = approvedPayments.filter((p) => p.actionType === 'renewal').length;
  const expiredCount = subscriptions.filter((s) => s.status === 'expired').length;
  const cancelledCount = subscriptions.filter((s) => s.status === 'cancelled').length;

  const denominator = activePaid.length + cancelledCount + expiredCount;
  const churnRatePct =
    denominator > 0 ? Number((((cancelledCount + expiredCount) / denominator) * 100).toFixed(2)) : null;

  const byPlan = (['starter', 'business', 'agency'] as PlanCode[]).map((code) => {
    const planSubs = activePaid.filter((s) => s.planCode === code);
    const planCollected = approvedPayments
      .filter((p) => p.planCode === code)
      .reduce((s, p) => s + Number(p.amountMyr || 0), 0);
    return {
      planCode: code,
      displayName: PLAN_CATALOG[code].label,
      activeSubscribers: planSubs.length,
      mrrMyr: Number(planSubs.reduce((s, x) => s + Number(x.priceMyr || 0), 0).toFixed(2)),
      actualCollectedMyr: Number(planCollected.toFixed(2)),
    };
  });

  return {
    recurring: {
      mrrMyr,
      arrMyr,
      activePaidSubscribers: activePaid.length,
      note: 'MRR/ARR dikira daripada langganan berstatus aktif sahaja, berasingan daripada kutipan tunai.',
    },
    collected: {
      actualCollectedMyr,
      refundedAmountMyr,
      netCollectedMyr,
      dailyCollectedMyr,
      weeklyCollectedMyr,
      monthlyCollectedMyr,
      pendingCount: pendingPayments.length,
      pendingAmountMyr,
    },
    lifecycle: {
      newSubscribersThisMonth,
      renewalsCount,
      expiredCount,
      cancelledCount,
      churnRatePct, // null => display N/A
    },
    byPlan,
  };
}

export function calculateAiCostAnalytics(
  runs: AiRunAnalyticsRow[],
  costLedger: CostLedgerRow[],
  netCollectedRevenueMyr: number,
  caps: { dailyCapMyr: number; monthlyCapMyr: number; alertThresholdPct: number },
  now: Date = new Date()
) {
  const dayPrefix = now.toISOString().slice(0, 10);
  const monthPrefix = now.toISOString().slice(0, 7);

  let totalTextRequests = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalImageCalls = 0;
  let totalChatCalls = 0;

  let estimatedAiCostMyr = 0;
  let actualAiCostMyr = 0;
  let hasActualAiBilling = false;
  let todayCostMyr = 0;
  let monthCostMyr = 0;

  const byRole: Record<string, { requests: number; tokens: number; estimatedCostMyr: number }> = {};
  const byPlan: Record<string, { requests: number; estimatedCostMyr: number }> = {};

  for (const r of runs) {
    if (r.imageCalls > 0) totalImageCalls += r.imageCalls;
    else totalTextRequests += 1;

    if (r.roleCode === 'chat' || r.roleCode === 'pa_chat') totalChatCalls += 1;

    totalInputTokens += r.inputTokens || 0;
    totalOutputTokens += r.outputTokens || 0;

    const est = Number(r.estimatedCostMyr || 0);
    estimatedAiCostMyr += est;

    let effectiveCost = est;
    if (r.costBasis === 'actual' && r.actualCostMyr !== null) {
      actualAiCostMyr += Number(r.actualCostMyr);
      effectiveCost = Number(r.actualCostMyr);
      hasActualAiBilling = true;
    } else if (r.costBasis === 'mock_zero') {
      effectiveCost = 0;
    }

    if (r.createdAt.startsWith(dayPrefix)) todayCostMyr += effectiveCost;
    if (r.createdAt.startsWith(monthPrefix)) monthCostMyr += effectiveCost;

    if (!byRole[r.roleCode]) {
      byRole[r.roleCode] = { requests: 0, tokens: 0, estimatedCostMyr: 0 };
    }
    byRole[r.roleCode].requests += 1;
    byRole[r.roleCode].tokens += (r.inputTokens || 0) + (r.outputTokens || 0);
    byRole[r.roleCode].estimatedCostMyr = Number((byRole[r.roleCode].estimatedCostMyr + est).toFixed(4));

    const pKey = r.planCode || 'unassigned';
    if (!byPlan[pKey]) {
      byPlan[pKey] = { requests: 0, estimatedCostMyr: 0 };
    }
    byPlan[pKey].requests += 1;
    byPlan[pKey].estimatedCostMyr = Number((byPlan[pKey].estimatedCostMyr + est).toFixed(4));
  }

  const infrastructureCostMyr = Number(
    costLedger
      .filter((c) => c.category === 'infrastructure')
      .reduce((s, c) => s + Number(c.amountMyr || 0), 0)
      .toFixed(2)
  );
  const paymentFeesMyr = Number(
    costLedger
      .filter((c) => c.category === 'payment_fee')
      .reduce((s, c) => s + Number(c.amountMyr || 0), 0)
      .toFixed(2)
  );

  const effectiveAiCostForMargin = hasActualAiBilling ? actualAiCostMyr : estimatedAiCostMyr;
  const totalOperatingCostMyr = Number(
    (effectiveAiCostForMargin + infrastructureCostMyr + paymentFeesMyr).toFixed(2)
  );
  const contributionProfitMyr = Number((netCollectedRevenueMyr - totalOperatingCostMyr).toFixed(2));
  const contributionMarginPct =
    netCollectedRevenueMyr > 0
      ? Number(((contributionProfitMyr / netCollectedRevenueMyr) * 100).toFixed(2))
      : null; // null => N/A

  const dailyPct = caps.dailyCapMyr > 0 ? Math.round((todayCostMyr / caps.dailyCapMyr) * 100) : 0;
  const monthlyPct = caps.monthlyCapMyr > 0 ? Math.round((monthCostMyr / caps.monthlyCapMyr) * 100) : 0;

  const alerts: string[] = [];
  if (dailyPct >= caps.alertThresholdPct) {
    alerts.push(`Amaran Kos Harian AI: ${dailyPct}% daripada had RM${caps.dailyCapMyr.toFixed(2)}.`);
  }
  if (monthlyPct >= caps.alertThresholdPct) {
    alerts.push(`Amaran Kos Bulanan AI: ${monthlyPct}% daripada had RM${caps.monthlyCapMyr.toFixed(2)}.`);
  }

  return {
    usage: {
      totalTextRequests,
      totalInputTokens,
      totalOutputTokens,
      totalImageCalls,
      totalChatCalls,
      byRole,
      byPlan,
    },
    costs: {
      estimatedAiCostMyr: Number(estimatedAiCostMyr.toFixed(4)),
      actualAiCostMyr: hasActualAiBilling ? Number(actualAiCostMyr.toFixed(4)) : null,
      actualAiCostLabel: hasActualAiBilling ? 'actual_recorded' : 'N/A (belum direkod daripada invois penyedia)',
      infrastructureCostMyr,
      paymentFeesMyr,
      totalOperatingCostMyr,
    },
    margin: {
      netCollectedRevenueMyr,
      contributionProfitMyr,
      contributionMarginPct, // null => N/A
      basis: hasActualAiBilling ? 'actual' : 'estimated',
    },
    budgetControls: {
      dailyCapMyr: caps.dailyCapMyr,
      monthlyCapMyr: caps.monthlyCapMyr,
      todayCostMyr: Number(todayCostMyr.toFixed(4)),
      monthCostMyr: Number(monthCostMyr.toFixed(4)),
      dailyUsagePct: dailyPct,
      monthlyUsagePct: monthlyPct,
      alerts,
    },
  };
}
