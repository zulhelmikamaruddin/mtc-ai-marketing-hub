/**
 * MTC AI Marketing Hub — Phase 5 Subscription Lifecycle & Manual Payment Engine
 * Zero-subscription-cost manual payment workflow by default (RM0/month dev target).
 * Modular gateway adapter ready for Stripe/Billplz/ToyyibPay/CHIP (disabled until Owner approval).
 */

import { PLAN_CATALOG, type PlanCode, type PlanEntitlement } from '../entitlements/plans.ts';

export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'cancelled' | 'expired' | 'suspended';
export type PaymentSubmissionStatus = 'pending' | 'approved' | 'rejected' | 'refunded';
export type PaymentActionType = 'activation' | 'renewal' | 'upgrade' | 'downgrade';
export type PaymentGatewayProvider = 'manual_only' | 'stripe' | 'billplz' | 'toyyibpay' | 'chip';

export interface SubscriptionRecord {
  id: string;
  ownerId: string;
  planCode: PlanCode;
  planVersion: number;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  lastCreditGrantPeriod?: string | null;
  cancelAtPeriodEnd?: boolean;
  pendingPlanCode?: PlanCode | null;
}

export interface CreditBalances {
  content: number;
  image: number;
  chat: number;
}

export interface ManualPaymentInput {
  ownerId: string;
  targetPlanCode: PlanCode;
  actionType: PaymentActionType;
  amountMyr: number;
  paymentMethod: 'bank_transfer' | 'duitnow_qr' | 'fpx_manual' | 'other';
  paymentReference: string;
  receiptStorageKey?: string | null;
  customerNote?: string;
}

export interface GatewayCheckoutResult {
  ok: boolean;
  provider: PaymentGatewayProvider;
  mode: 'manual_verification' | 'blocked_unapproved';
  message: string;
  checkoutUrl?: string;
}

export const PLAN_RANK: Record<PlanCode, number> = {
  starter: 1,
  business: 2,
  agency: 3,
};

/**
 * Normalize payment reference to prevent case/whitespace duplicates.
 */
export function normalizePaymentReference(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toUpperCase();
}

/**
 * Validate a customer manual payment submission.
 * Enforces:
 * - Never activates subscription on upload (always starts as 'pending')
 * - Rejects duplicate payment references
 * - Rejects banking passwords / card numbers in notes/reference
 */
export function validateManualPaymentSubmission(
  input: ManualPaymentInput,
  existingReferences: Set<string>
): { ok: boolean; normalizedReference?: string; initialStatus?: 'pending'; error?: string } {
  const plan = PLAN_CATALOG[input.targetPlanCode];
  if (!plan) {
    return { ok: false, error: 'Pelan langganan tidak sah.' };
  }

  const normalized = normalizePaymentReference(input.paymentReference || '');
  if (normalized.length < 4 || normalized.length > 64) {
    return { ok: false, error: 'Nombor rujukan pembayaran mestilah antara 4 hingga 64 aksara.' };
  }

  if (existingReferences.has(normalized)) {
    return {
      ok: false,
      error: `Nombor rujukan pembayaran "${normalized}" sudah wujud. Pengaktifan pendua disekat.`,
    };
  }

  // Block accidental sensitive card/banking credential submission
  const combinedText = `${input.paymentReference} ${input.customerNote || ''}`;
  if (/\b(?:\d[ -]*?){13,19}\b/.test(combinedText) || /cvv|cvc|pin\s*bank|password/i.test(combinedText)) {
    return {
      ok: false,
      error: 'Jangan masukkan nombor kad bank, CVV, PIN atau kata laluan perbankan. Masukkan nombor rujukan transaksi sahaja.',
    };
  }

  if (input.amountMyr < plan.priceMyr) {
    return {
      ok: false,
      error: `Jumlah pembayaran RM${input.amountMyr.toFixed(2)} kurang daripada harga pelan ${plan.label} (RM${plan.priceMyr.toFixed(2)}).`,
    };
  }

  return {
    ok: true,
    normalizedReference: normalized,
    initialStatus: 'pending',
  };
}

/**
 * Detect whether a subscription is currently expired or restricted from AI/publishing operations.
 */
export function evaluateSubscriptionAccess(
  sub: SubscriptionRecord,
  accountStatus: 'active' | 'suspended',
  now: Date = new Date()
): {
  canUsePlatform: boolean;
  effectiveStatus: SubscriptionStatus;
  reason?: string;
} {
  if (accountStatus === 'suspended' || sub.status === 'suspended') {
    return {
      canUsePlatform: false,
      effectiveStatus: 'suspended',
      reason: 'Akaun pelanggan sedang digantung oleh Super Admin. Hubungi sokongan untuk pengaktifan semula.',
    };
  }

  const periodEnd = new Date(sub.currentPeriodEnd);
  const isPastExpiry = Number.isFinite(periodEnd.getTime()) && now.getTime() > periodEnd.getTime();

  if (sub.status === 'expired' || isPastExpiry) {
    return {
      canUsePlatform: false,
      effectiveStatus: 'expired',
      reason: 'Langganan telah tamat tempoh. Sila perbaharui pelan anda untuk meneruskan penjanaan dan penerbitan.',
    };
  }

  if (sub.status === 'cancelled' && isPastExpiry) {
    return {
      canUsePlatform: false,
      effectiveStatus: 'expired',
      reason: 'Langganan yang dibatalkan telah tamat tempoh.',
    };
  }

  if (sub.status === 'past_due') {
    return {
      canUsePlatform: false,
      effectiveStatus: 'past_due',
      reason: 'Pembayaran tertunggak. Sila kemukakan pengesahan pembayaran.',
    };
  }

  return {
    canUsePlatform: true,
    effectiveStatus: sub.status,
  };
}

/**
 * Compute monthly credit grant idempotently for a billing period (YYYY-MM).
 * Never duplicates grants for the same period and NEVER silently overwrites existing credits.
 */
export function computeMonthlyCreditGrant(
  sub: SubscriptionRecord,
  currentBalances: CreditBalances,
  periodKey: string,
  planOverride?: PlanEntitlement
): {
  granted: boolean;
  periodKey: string;
  delta: CreditBalances;
  newBalances: CreditBalances;
  reason: string;
} {
  if (sub.lastCreditGrantPeriod === periodKey) {
    return {
      granted: false,
      periodKey,
      delta: { content: 0, image: 0, chat: 0 },
      newBalances: { ...currentBalances },
      reason: `Peruntukan kredit bulanan untuk tempoh ${periodKey} sudah diberikan (pendua disekat).`,
    };
  }

  const plan = planOverride || PLAN_CATALOG[sub.planCode];
  const delta: CreditBalances = {
    content: plan.contentLimit,
    image: plan.imageLimit,
    chat: plan.chatCreditsLimit,
  };

  return {
    granted: true,
    periodKey,
    delta,
    newBalances: {
      content: currentBalances.content + delta.content,
      image: currentBalances.image + delta.image,
      chat: currentBalances.chat + delta.chat,
    },
    reason: `Kredit bulanan ${plan.label} (${periodKey}) ditambah tanpa memadam baki sedia ada.`,
  };
}

/**
 * Evaluate plan upgrade or downgrade safely.
 * - Upgrade: grants ONLY the positive difference (or full cycle if renewing), never overwrites existing credits.
 * - Downgrade: schedules for next period end, preserves all existing credits & warns if connected social accounts/brands exceed target plan (never silently deletes customer data).
 */
export function evaluatePlanChange(params: {
  currentPlanCode: PlanCode;
  targetPlanCode: PlanCode;
  currentBalances: CreditBalances;
  connectedSocialCount: number;
  workspaceCount: number;
}): {
  direction: 'upgrade' | 'downgrade' | 'same';
  effectiveTiming: 'immediate_after_verification' | 'next_billing_cycle';
  creditTopUpDelta: CreditBalances;
  preservedCredits: CreditBalances;
  warnings: string[];
} {
  const curr = PLAN_CATALOG[params.currentPlanCode];
  const target = PLAN_CATALOG[params.targetPlanCode];

  if (params.currentPlanCode === params.targetPlanCode) {
    return {
      direction: 'same',
      effectiveTiming: 'immediate_after_verification',
      creditTopUpDelta: { content: 0, image: 0, chat: 0 },
      preservedCredits: { ...params.currentBalances },
      warnings: [],
    };
  }

  if (PLAN_RANK[params.targetPlanCode] > PLAN_RANK[params.currentPlanCode]) {
    const creditTopUpDelta: CreditBalances = {
      content: Math.max(0, target.contentLimit - curr.contentLimit),
      image: Math.max(0, target.imageLimit - curr.imageLimit),
      chat: Math.max(0, target.chatCreditsLimit - curr.chatCreditsLimit),
    };
    return {
      direction: 'upgrade',
      effectiveTiming: 'immediate_after_verification',
      creditTopUpDelta,
      preservedCredits: {
        content: params.currentBalances.content + creditTopUpDelta.content,
        image: params.currentBalances.image + creditTopUpDelta.image,
        chat: params.currentBalances.chat + creditTopUpDelta.chat,
      },
      warnings: [],
    };
  }

  // Downgrade path — NEVER silently delete accounts/brands or zero out existing credits
  const warnings: string[] = [];
  if (params.connectedSocialCount > target.socialLimit) {
    warnings.push(
      `Anda mempunyai ${params.connectedSocialCount} akaun sosial bersambung, melebihi had ${target.socialLimit} untuk ${target.label}. Data anda tidak akan dipadam, tetapi anda perlu memilih akaun aktif selepas kitaran tamat.`
    );
  }
  if (!target.multiBrand && params.workspaceCount > 1) {
    warnings.push(
      `${target.label} menyokong 1 jenama sahaja. ${params.workspaceCount - 1} jenama tambahan akan ditukar kepada mod baca sahaja (tidak dipadam) pada kitaran seterusnya.`
    );
  }

  return {
    direction: 'downgrade',
    effectiveTiming: 'next_billing_cycle',
    creditTopUpDelta: { content: 0, image: 0, chat: 0 },
    preservedCredits: { ...params.currentBalances },
    warnings,
  };
}

/**
 * Evaluate Agency shared quota across multiple brands.
 * All workspaces under the same Agency owner share the single subscription pool (50 socials, 500 content, 500 image, 3000 chat).
 * Daily cap of 2 Master Content cycles per brand per day remains enforced per workspace.
 */
export function evaluateAgencySharedQuota(params: {
  planCode: PlanCode;
  brandUsages: Array<{
    workspaceId: string;
    brandName: string;
    connectedSocials: number;
    contentUsedThisMonth: number;
    imageUsedThisMonth: number;
    chatUsedThisMonth: number;
    todayCycles: number;
  }>;
}) {
  const plan = PLAN_CATALOG[params.planCode];
  const totalSocials = params.brandUsages.reduce((s, b) => s + b.connectedSocials, 0);
  const totalContent = params.brandUsages.reduce((s, b) => s + b.contentUsedThisMonth, 0);
  const totalImage = params.brandUsages.reduce((s, b) => s + b.imageUsedThisMonth, 0);
  const totalChat = params.brandUsages.reduce((s, b) => s + b.chatUsedThisMonth, 0);

  return {
    planCode: params.planCode,
    multiBrandAllowed: plan.multiBrand,
    brandCount: params.brandUsages.length,
    sharedTotals: {
      socials: { used: totalSocials, limit: plan.socialLimit, remaining: Math.max(0, plan.socialLimit - totalSocials) },
      content: { used: totalContent, limit: plan.contentLimit, remaining: Math.max(0, plan.contentLimit - totalContent) },
      image: { used: totalImage, limit: plan.imageLimit, remaining: Math.max(0, plan.imageLimit - totalImage) },
      chat: { used: totalChat, limit: plan.chatCreditsLimit, remaining: Math.max(0, plan.chatCreditsLimit - totalChat) },
    },
    perBrandDailyCapExceeded: params.brandUsages
      .filter((b) => b.todayCycles >= 2)
      .map((b) => b.workspaceId),
  };
}

/**
 * Modular Payment Gateway Adapter (RM0 dev mode by default).
 * Blocks paid gateways (Stripe, Billplz, ToyyibPay, CHIP) unless explicitly enabled by Owner env flag.
 */
export function createPaymentGatewaySession(
  provider: PaymentGatewayProvider,
  planCode: PlanCode
): GatewayCheckoutResult {
  if (provider === 'manual_only') {
    return {
      ok: true,
      provider: 'manual_only',
      mode: 'manual_verification',
      message: `Mod pembayaran manual aktif (RM0 kos transaksi pembangunan) untuk ${PLAN_CATALOG[planCode].label}. Sila hantar nombor rujukan pembayaran untuk pengesahan Super Admin.`,
    };
  }

  const liveApproved = process.env.ALLOW_LIVE_PAYMENT_GATEWAY === 'true';
  if (!liveApproved) {
    return {
      ok: false,
      provider,
      mode: 'blocked_unapproved',
      message: `Gateway berbayar (${provider}) disekat dalam mod pembangunan RM0. Aktifkan hanya selepas kelulusan pemilik (ALLOW_LIVE_PAYMENT_GATEWAY=true).`,
    };
  }

  return {
    ok: true,
    provider,
    mode: 'manual_verification',
    message: `Adapter ${provider} sedia untuk integrasi checkout pengeluaran.`,
  };
}
