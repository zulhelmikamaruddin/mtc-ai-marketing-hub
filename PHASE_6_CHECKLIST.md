# MTC AI Marketing Hub — Phase 6 Security, Reliability, Performance & Scaling Checklist

**Phase 6 Goal:** Security Audit, Authenticated Tenant Isolation Gate, Reliability & Lease Recovery, Free-Tier Performance Optimization, Load Testing (10–1,000 Customers), System Health Monitoring, Backup/DR, and Phase 7 Production Readiness — at **RM0/month** during development.

---

## 1. Final Phase 5 Verification
- [x] Confirmed `0006_phase5_billing_analytics_admin.sql` executed cleanly in Supabase (`Success. No rows returned`) and verified `PHASE5_ANON_LEAKS=0`.
- [x] Verified all 13 Super Admin modules connected to `requireSuperAdmin()` backend APIs with mandatory audit logging.

## 2. Security Audit & Hardening
- [x] Audited all `SECURITY DEFINER` functions across `supabase/migrations/`.
- [x] Created `supabase/migrations/0007_phase6_security_reliability.sql` fixing:
  - `SET search_path = public, pg_temp` on all `SECURITY DEFINER` functions.
  - `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon, authenticated` on privileged internal RPCs (`claim_due_publish_jobs`, `allocate_telegram_pa_bot`, `recover_expired_publish_leases`).
  - Cross-tenant caller validation inside `reserve_credit_atomic`, `refund_credit_atomic`, and `grant_monthly_credits_atomic`.
  - Persistent `auth_rate_limits` table (RLS admin-only).
- [x] Added HTTP Security Headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`) in `next.config.ts`.
- [x] Implemented prompt-injection detection, text sanitization, token budget cap, request size cap, same-origin CSRF helper, and Paid AI Kill Switch (`src/lib/security/hardening.ts`).
- [x] Scanned `src/components/` confirming zero secret/token leaks in frontend bundles.

## 3. Mandatory Authenticated Tenant Isolation Gate
- [x] Built executable verifier script `scripts/verify-tenant-isolation.mjs` testing 17 tenant tables + privileged RPCs + cross-tenant debit probes.
- [ ] **PENDING OWNER ACTION:** Run `0007_phase6_security_reliability.sql`, create 2 test customer accounts in Supabase Auth, and execute `node scripts/verify-tenant-isolation.mjs` to close the mandatory authenticated cross-tenant gate (see `TENANT_ISOLATION_TEST_REPORT.md`).

## 4. Reliability, Load Testing & System Health
- [x] Added `recover_expired_publish_leases()` RPC and unit-tested expired lease recovery + `unknown_outcome` reconciliation.
- [x] Added 7 peak-load partial/composite PostgreSQL indexes in `0007_phase6_security_reliability.sql`.
- [x] Executed isolated local load simulation (`scripts/load-simulation.mjs`) across 10, 50, 100, 500, and 1,000 customer tiers (zero live posts, zero paid AI).
- [x] Built `/api/admin/health` and connected Super Admin `Automation & System Health` to real DB latency, queue counts, expired leases, AI kill switch, and honest `N/A` placeholders (zero fabricated health percentages).

## 5. Documentation & Verification
- [x] Created all 7 Phase 6 reports (`PHASE_6_CHECKLIST.md`, `SECURITY_AUDIT_REPORT.md`, `TENANT_ISOLATION_TEST_REPORT.md`, `PERFORMANCE_AND_SCALING_REPORT.md`, `BACKUP_AND_RECOVERY_GUIDE.md`, `PRODUCTION_READINESS_CHECKLIST.md`, `INFRASTRUCTURE_COST_PROJECTION.md`).
- [x] Updated `PROJECT_STATUS.md`, `SYSTEM_ARCHITECTURE.md`, `DATABASE_PLAN.md`, and `references/PRD_V4.md`.
- [x] Run TypeScript check (0 errors), full Phase 1–6 test suite (**41/41 passing**), and clean `next build` (**31/31 routes**).
- [x] Owner ran `0007_phase6_security_reliability.sql` in Supabase SQL Editor (**Confirmed: `Success. No rows returned`**).
- [ ] Owner completes authenticated 2-customer isolation run (`node scripts/verify-tenant-isolation.mjs`) and signs off Phase 6 before Phase 7.
