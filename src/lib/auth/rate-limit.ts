/**
 * Sliding-window login rate limiter (in-memory per server instance).
 * Protects Customer and Super Admin login endpoints from brute-force attempts.
 */

interface AttemptBucket {
  timestamps: number[];
}

const buckets = new Map<string, AttemptBucket>();

export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export function checkLoginRateLimit(
  key: string,
  nowMs: number = Date.now(),
  maxAttempts: number = LOGIN_MAX_ATTEMPTS,
  windowMs: number = LOGIN_WINDOW_MS
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const bucket = buckets.get(key) ?? { timestamps: [] };
  const cutoff = nowMs - windowMs;
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxAttempts) {
    const oldest = bucket.timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    buckets.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  buckets.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function recordFailedLogin(key: string, nowMs: number = Date.now()): void {
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps.push(nowMs);
  buckets.set(key, bucket);
}

export function clearLoginAttempts(key: string): void {
  buckets.delete(key);
}
