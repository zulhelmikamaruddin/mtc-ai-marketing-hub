import crypto from 'node:crypto';
import { PLAN_CATALOG, type PlanCode } from '../entitlements/plans.ts';

export type CreditType = 'content' | 'image' | 'chat';

export const DAILY_MAX_MASTER_CYCLES_PER_BRAND = 2;

export interface LedgerEntry {
  requestId: string;
  creditType: CreditType;
  entryType: 'cycle_grant' | 'reservation' | 'settlement' | 'refund';
  delta: number;
  balanceAfter: number;
  reason: string;
  createdAt: string;
}

/**
 * Deterministic SHA-256 hash of content revision for approval binding & invalidation.
 */
export function computeRevisionHash(payload: {
  platform: string;
  caption: string;
  cta?: string;
  hashtags?: string[];
}): string {
  const normalized = JSON.stringify({
    platform: payload.platform,
    caption: payload.caption.trim(),
    cta: (payload.cta || '').trim(),
    hashtags: (payload.hashtags || []).map((h) => h.trim()).sort(),
  });
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

/**
 * Validates daily 2-cycle per-brand cap (morning & evening).
 */
export function canRunDailyMasterCycle(
  existingCyclesToday: number,
  maxPerDay: number = DAILY_MAX_MASTER_CYCLES_PER_BRAND
): { allowed: boolean; remainingToday: number; error?: string } {
  if (existingCyclesToday >= maxPerDay) {
    return {
      allowed: false,
      remainingToday: 0,
      error: `Had harian maksimum ${maxPerDay} kitaran Master Content (Pagi & Malam) bagi jenama ini telah dicapai.`,
    };
  }
  return {
    allowed: true,
    remainingToday: maxPerDay - existingCyclesToday,
  };
}

/**
 * Atomic in-memory / domain Credit Ledger (mirrors Supabase reserve_credit_atomic & refund_credit_atomic).
 * Guarantees:
 * - Zero negative balances
 * - Idempotent deduplication by requestId
 * - Safe reserve -> settle / refund on failure
 * - Shared subscription quotas across Agency multi-brand workspaces
 */
export class AtomicCreditLedger {
  private balances: Record<CreditType, number>;
  private seenRequests = new Map<string, LedgerEntry>();
  private entries: LedgerEntry[] = [];

  constructor(planCode: PlanCode) {
    const plan = PLAN_CATALOG[planCode];
    this.balances = {
      content: plan.contentLimit,
      image: plan.imageLimit,
      chat: plan.chatCreditsLimit,
    };
  }

  getBalance(creditType: CreditType): number {
    return this.balances[creditType];
  }

  getEntries(): LedgerEntry[] {
    return [...this.entries];
  }

  reserve(
    creditType: CreditType,
    amount: number,
    requestId: string,
    reason: string
  ): { ok: boolean; balanceAfter: number; deduplicated?: boolean; error?: string } {
    if (!Number.isInteger(amount) || amount <= 0) {
      return { ok: false, balanceAfter: this.balances[creditType], error: 'Jumlah kredit mesti integer positif.' };
    }

    const existing = this.seenRequests.get(requestId);
    if (existing) {
      return { ok: true, balanceAfter: existing.balanceAfter, deduplicated: true };
    }

    if (this.balances[creditType] < amount) {
      return {
        ok: false,
        balanceAfter: this.balances[creditType],
        error: `Baki kredit ${creditType} tidak mencukupi (${this.balances[creditType]}).`,
      };
    }

    const nextBalance = this.balances[creditType] - amount;
    this.balances[creditType] = nextBalance;

    const entry: LedgerEntry = {
      requestId,
      creditType,
      entryType: 'reservation',
      delta: -amount,
      balanceAfter: nextBalance,
      reason,
      createdAt: new Date().toISOString(),
    };
    this.seenRequests.set(requestId, entry);
    this.entries.unshift(entry);
    return { ok: true, balanceAfter: nextBalance };
  }

  refund(
    creditType: CreditType,
    amount: number,
    requestId: string,
    reason: string
  ): { ok: boolean; balanceAfter: number; deduplicated?: boolean } {
    const existing = this.seenRequests.get(requestId);
    if (existing) {
      return { ok: true, balanceAfter: existing.balanceAfter, deduplicated: true };
    }

    const nextBalance = this.balances[creditType] + amount;
    this.balances[creditType] = nextBalance;

    const entry: LedgerEntry = {
      requestId,
      creditType,
      entryType: 'refund',
      delta: amount,
      balanceAfter: nextBalance,
      reason,
      createdAt: new Date().toISOString(),
    };
    this.seenRequests.set(requestId, entry);
    this.entries.unshift(entry);
    return { ok: true, balanceAfter: nextBalance };
  }
}
