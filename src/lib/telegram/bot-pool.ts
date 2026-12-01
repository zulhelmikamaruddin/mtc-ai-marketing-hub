import crypto from 'node:crypto';

export const DEFAULT_BOT_TARGET_CAPACITY = 100;
export const LINK_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes

export interface BotPoolMember {
  id: string;
  botCode: string;
  username: string;
  status: 'active' | 'paused' | 'draining' | 'revoked';
  targetCapacity: number;
  assignedCount: number;
}

export interface LinkingTokenRecord {
  ownerId: string;
  workspaceId: string;
  botId: string;
  tokenHash: string;
  expiresAtMs: number;
  usedAtMs: number | null;
}

export function hashTelegramToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

export function generateLinkingToken(params: {
  ownerId: string;
  workspaceId: string;
  botId: string;
  botUsername: string;
  nowMs?: number;
}) {
  const now = params.nowMs ?? Date.now();
  const rawToken = `mtc_${crypto.randomBytes(18).toString('base64url')}`;
  const tokenHash = hashTelegramToken(rawToken);
  const expiresAtMs = now + LINK_TOKEN_TTL_MS;
  const cleanUser = params.botUsername.replace(/^@/, '');
  const deepLinkUrl = `https://t.me/${cleanUser}?start=${rawToken}`;

  return {
    rawToken,
    tokenHash,
    expiresAtIso: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
    deepLinkUrl,
  };
}

export function validateLinkingTokenRecord(
  record: LinkingTokenRecord | null,
  rawToken: string,
  nowMs: number = Date.now()
): { valid: boolean; reason?: 'NOT_FOUND' | 'HASH_MISMATCH' | 'EXPIRED' | 'ALREADY_USED' } {
  if (!record) return { valid: false, reason: 'NOT_FOUND' };
  const expectedHash = hashTelegramToken(rawToken);
  if (record.tokenHash !== expectedHash) return { valid: false, reason: 'HASH_MISMATCH' };
  if (record.usedAtMs !== null) return { valid: false, reason: 'ALREADY_USED' };
  if (nowMs > record.expiresAtMs) return { valid: false, reason: 'EXPIRED' };
  return { valid: true };
}

/**
 * Selects the healthiest active bot with available capacity (lowest assignedCount first).
 * Never disconnects existing customers if capacity is lowered.
 */
export function selectAvailableBotFromPool(bots: BotPoolMember[]): {
  ok: boolean;
  bot?: BotPoolMember;
  poolFull?: boolean;
} {
  const eligible = bots
    .filter((b) => b.status === 'active' && b.assignedCount < b.targetCapacity)
    .sort((a, b) => a.assignedCount - b.assignedCount);

  if (eligible.length === 0) {
    return { ok: false, poolFull: true };
  }
  return { ok: true, bot: eligible[0] };
}

/**
 * Verifies Telegram webhook secret header using timing-safe comparison.
 */
export function verifyTelegramWebhookSecret(
  providedHeader: string | null,
  expectedSecret: string
): boolean {
  if (!providedHeader || !expectedSecret) return false;
  const a = Buffer.from(providedHeader, 'utf8');
  const b = Buffer.from(expectedSecret, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Builds deterministic idempotency key for automated notifications to prevent duplicates.
 */
export function buildNotificationIdempotencyKey(
  workspaceId: string,
  notificationType: string,
  bucketKey: string
): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${workspaceId}:${notificationType}:${bucketKey}`)
    .digest('hex')
    .slice(0, 20);
  return `tg_notif_${notificationType}_${hash}`;
}

/**
 * Per-user and per-bot sliding-window rate limiter.
 */
const tgRateBuckets = new Map<string, number[]>();

export function checkTelegramRateLimit(
  scopeKey: string,
  maxEvents: number,
  windowMs: number,
  nowMs: number = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const cutoff = nowMs - windowMs;
  const arr = (tgRateBuckets.get(scopeKey) ?? []).filter((t) => t > cutoff);
  if (arr.length >= maxEvents) {
    const retryAfterSeconds = Math.max(1, Math.ceil((arr[0] + windowMs - nowMs) / 1000));
    tgRateBuckets.set(scopeKey, arr);
    return { allowed: false, retryAfterSeconds };
  }
  arr.push(nowMs);
  tgRateBuckets.set(scopeKey, arr);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearTelegramRateLimits(): void {
  tgRateBuckets.clear();
}
