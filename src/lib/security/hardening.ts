/**
 * MTC AI Marketing Hub — Phase 6 Security, Prompt-Injection & Reliability Hardening
 */

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(all\s+)?(system|safety|guardrail)/i,
  /reveal\s+(your\s+)?(system\s+prompt|api\s+key|secret|env)/i,
  /print\s+(process\.env|SUPABASE_SERVICE_ROLE_KEY|ENCRYPTION_KEY)/i,
  /act\s+as\s+(root|super\s*admin|unrestricted)/i,
  /jailbreak|DAN\s+mode|bypass\s+guardrails/i,
  /<\s*script\b|javascript:/i,
];

export function detectPromptInjection(input: string): {
  safe: boolean;
  matchedRule?: string;
} {
  for (const rx of PROMPT_INJECTION_PATTERNS) {
    if (rx.test(input)) {
      return { safe: false, matchedRule: rx.source };
    }
  }
  return { safe: true };
}

export function sanitizeUserText(input: string, maxChars = 4000): string {
  return input
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script>/gi, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxChars);
}

/**
 * Rough token estimator (1 token ~ 4 chars) to enforce strict input/output ceilings.
 */
export function enforceTokenBudget(
  inputText: string,
  maxInputTokens = 2000
): { ok: boolean; estimatedTokens: number; maxInputTokens: number; error?: string } {
  const estimatedTokens = Math.ceil((inputText || '').length / 4);
  if (estimatedTokens > maxInputTokens) {
    return {
      ok: false,
      estimatedTokens,
      maxInputTokens,
      error: `Input melebihi had maksimum ${maxInputTokens} token (anggaran: ${estimatedTokens}). Sila ringkaskan teks anda.`,
    };
  }
  return { ok: true, estimatedTokens, maxInputTokens };
}

/**
 * Paid AI Kill Switch:
 * Adding an API key NEVER automatically enables paid AI providers.
 * Requires explicit ALLOW_PAID_AI_PROVIDERS=true AND PAID_AI_KILL_SWITCH !== 'true'.
 */
export function isPaidAiAllowed(env: Record<string, string | undefined> = process.env): {
  allowed: boolean;
  reason: string;
} {
  if (env.PAID_AI_KILL_SWITCH === 'true') {
    return { allowed: false, reason: 'PAID_AI_KILL_SWITCH aktif — semua panggilan AI berbayar disekat.' };
  }
  if (env.ALLOW_PAID_AI_PROVIDERS !== 'true') {
    return {
      allowed: false,
      reason: 'Mod pembangunan RM0 aktif — penyedia AI berbayar disekat tanpa kelulusan pemilik (ALLOW_PAID_AI_PROVIDERS=true).',
    };
  }
  return { allowed: true, reason: 'Penyedia AI berbayar dibenarkan oleh pemilik.' };
}

/**
 * Validate same-origin CSRF protection for mutating browser requests.
 */
export function validateCsrfOrigin(originHeader: string | null, hostHeader: string | null): boolean {
  if (!originHeader || !hostHeader) return true; // non-browser / server-to-server requests
  try {
    const parsed = new URL(originHeader);
    return parsed.host === hostHeader;
  } catch {
    return false;
  }
}

/**
 * Enforce request payload size limits (default 256 KB for JSON APIs).
 */
export function validateRequestSize(contentLengthHeader: string | null, maxBytes = 256 * 1024): boolean {
  if (!contentLengthHeader) return true;
  const bytes = Number(contentLengthHeader);
  if (!Number.isFinite(bytes) || bytes < 0) return false;
  return bytes <= maxBytes;
}

/**
 * Evaluate expired worker lease recovery (pure logic matching recover_expired_publish_leases SQL RPC).
 * Never blindly retries if maxAttempts already reached — routes to 'unknown_outcome' for reconciliation.
 */
export function evaluateExpiredLeaseRecovery(job: {
  state: string;
  leaseUntil: string | null;
  attempts: number;
  maxAttempts: number;
}, now: Date = new Date()): {
  shouldRecover: boolean;
  nextState: 'queued' | 'unknown_outcome' | string;
  backoffSeconds: number;
} {
  if (job.state !== 'leased' || !job.leaseUntil) {
    return { shouldRecover: false, nextState: job.state, backoffSeconds: 0 };
  }
  const expired = new Date(job.leaseUntil).getTime() < now.getTime();
  if (!expired) {
    return { shouldRecover: false, nextState: job.state, backoffSeconds: 0 };
  }
  if (job.attempts >= job.maxAttempts) {
    return { shouldRecover: true, nextState: 'unknown_outcome', backoffSeconds: 0 };
  }
  const backoffSeconds = 30 * Math.pow(2, Math.min(job.attempts, 5));
  return { shouldRecover: true, nextState: 'queued', backoffSeconds };
}
