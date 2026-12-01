# MTC AI Marketing Hub — Phase 6 Security Audit Report

**Audit Date:** 2 December 2026  
**Scope:** Supabase PostgreSQL Schema & RPCs, Next.js App Router APIs, Middleware, Frontend Bundles, AI Guardrails, and Billing Workflow.

---

## 1. Security Findings & Remediations

| ID | Severity | Finding | Status | Remediation |
|---|---|---|---|---|
| **SEC-01** | **CRITICAL** | `SECURITY DEFINER` RPCs (`reserve_credit_atomic`, `refund_credit_atomic`, `claim_due_publish_jobs`, `allocate_telegram_pa_bot`, `grant_monthly_credits_atomic`) lacked pinned `SET search_path` and had default PostgreSQL `PUBLIC` execute grants, creating a potential cross-tenant RPC invocation vector over PostgREST. | **FIXED IN `0007`** | `supabase/migrations/0007_phase6_security_reliability.sql` pins `SET search_path = public, pg_temp` on all `SECURITY DEFINER` functions, revokes `PUBLIC`/`anon`/`authenticated` execute on internal worker RPCs, and enforces `p_owner_id = auth.uid()` or `is_verified_super_admin()` inside credit RPCs. |
| **SEC-02** | **HIGH** | Missing HTTP security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`) in `next.config.ts`. | **FIXED** | Added full security header policy to `next.config.ts`. |
| **SEC-03** | **HIGH** | Login rate limiting was memory-only (`Map`), resetting across serverless cold starts. | **FIXED IN `0007`** | Added persistent `public.auth_rate_limits` table (RLS admin/service-role only) for distributed enforcement alongside in-memory fallback. |
| **SEC-04** | **HIGH** | Prompt-injection filtering, payload size caps, and explicit Paid AI Kill Switch needed centralized enforcement. | **FIXED** | Implemented `src/lib/security/hardening.ts` (`detectPromptInjection`, `enforceTokenBudget`, `validateRequestSize`, `validateCsrfOrigin`, `isPaidAiAllowed`) + unit tests in `tests/phase6.test.ts`. |
| **SEC-05** | **MEDIUM** | Frontend bundle secret exposure scan (`SERVICE_ROLE`, `ENCRYPTION_KEY`, `GEMINI_API_KEY`, `secret_ciphertext`, `token_ciphertext`). | **PASSED (0 LEAKS)** | Verified 0 matches across `src/components/`. |
| **SEC-06** | **MEDIUM** | Super Admin MFA policy alignment. | **VERIFIED** | Super Admin MFA remains optional (NOT mandatory); email/password + `admin_users` allowlist + login rate limiting + password recovery + mandatory `admin_audit_logs` enforced on all `/api/admin/*` routes. |
| **SEC-07** | **MANDATORY GATE** | Authenticated 2-customer cross-tenant isolation test against live Supabase. | **PENDING OWNER CREDENTIALS** | Executable verifier `scripts/verify-tenant-isolation.mjs` ready. Not marked passed until executed with 2 real test accounts (see `TENANT_ISOLATION_TEST_REPORT.md`). |

---

## 2. Remaining Risks to Track in Phase 7
1. **Must run `0007_phase6_security_reliability.sql`** in Supabase SQL Editor immediately so `SEC-01` and `SEC-03` take effect on live PostgreSQL.
2. **Service Role Key & Encryption Key** must only be entered in Vercel Environment Variables (Server-Side) — never prefixed with `NEXT_PUBLIC_`.
3. **OAuth State & PKCE:** Must be verified end-to-end against Meta (Facebook/Instagram/Threads) and TikTok OAuth apps during Phase 7 live integration.
