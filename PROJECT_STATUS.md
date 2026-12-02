# MTC AI Marketing Hub — Project Status

**Last Updated:** 2 December 2026  
**Current Phase:** Phase 6.1 — Full Frontend & Backend Integration (**LIVE UAT VERIFIED BY OWNER — Ready for Owner Sign-Off to Phase 7 Rollout**)  
**Production URL:** `https://mtc-ai-marketing-hub.vercel.app`  
**Active Project Directory:** `C:\Users\suhai\.gemini\antigravity\scratch\mtc-ai-marketing-hub`

---

## Phase Progress Summary

| Phase | Scope | Status | Gate Sign-Off |
|---|---|---|---|
| **Phase 0–5** | Audit, Foundation, AI Staff, Social Queue, Telegram PA, Billing & 13 Admin Modules | **Completed (SQL `0001`–`0006` Executed)** | Approved |
| **Phase 6** | Security, Reliability, Performance & Scaling | **Completed (SQL `0007` Executed)** | Approved |
| **Phase 6.1** | **Full Frontend & Backend Real Data Integration** | **Verified Live on Vercel (`e0fc18e`, SQL `0008` Executed)** | **Owner UAT Confirmed** |
| **Phase 7** | Beta Testing & Commercial Launch | Engineering Ready — Awaiting Owner Rollout Approval | Pending |

---

## Phase 6.1 Critical Bug Fix Summary (Post-Failed UAT)
- [x] **Root Cause #1 (All 7 APIs HTTP 500):** `requireCustomerSession()` in `src/lib/auth/guards.ts` attempted to insert into `public.profiles` and `public.subscriptions` using the user-scoped RLS client (which had no `INSERT` policy on `profiles`/`subscriptions`), causing `WORKSPACE_INIT_FAILED` (HTTP 500) on all 7 Customer APIs. **Fixed** by using server-only `createSupabaseAdminClient()` for idempotent customer bootstrap (`profiles` + `workspaces` + blank `0/14` `brand_profile_versions`) after JWT verification, never silently assigning fake paid subscriptions (`subscriptionStatus: 'inactive'` when unpaid), and creating additive migration `supabase/migrations/0008_phase6_1_customer_provisioning_rls.sql`.
- [x] **Root Cause #2 (Home Tab & Super Admin Leftover Demo Stats):** Removed `24.8K (+18%)`, `1,240 (+26%)`, `+86 (+12%)`, `Views (DEMO)`, `Data Simulasi`, `DEMO •`, `Barisan Penerbitan (DEMO)`, `MRR AKTIF (STAGING DEMO)`, and `MRR Aktif (Demo)` across `CustomerApp.tsx`, `SuperAdminApp.tsx`, and `AppShell.tsx`. Verified 0 matches across entire `src/`.
- [ ] **Pending Owner Actions:**
  1. ~~Run additive SQL `supabase/migrations/0008_phase6_1_customer_provisioning_rls.sql` in Supabase SQL Editor.~~ (**Confirmed executed: `Success. No rows returned`**)
  2. Verify `SUPABASE_SERVICE_ROLE_KEY` in Vercel Environment Variables is set to the actual Supabase `service_role` key (not a placeholder).
  3. Re-test `https://mtc-ai-marketing-hub.vercel.app` & `/admin` after Vercel finishes redeploying (`e0fc18e`), and execute `node scripts/verify-tenant-isolation.mjs` with 2 authenticated test accounts.
