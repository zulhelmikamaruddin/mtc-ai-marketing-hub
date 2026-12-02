# MTC AI Marketing Hub — End-to-End Test Report (Phase 6.1)

**Date:** 2 December 2026  
**Honesty Rule:** Every test below reports ACTUAL execution results. Tests requiring Owner-created authenticated Supabase customer accounts are explicitly marked **PENDING OWNER EXECUTION** — never fabricated.

---

## 1. Automated & Live Infrastructure Tests (Executed — Actual Results)

| Test Case | Action Performed | Expected Result | Actual Result | Verification / Evidence | Status |
|---|---|---|---|---|---|
| **T-01** TypeScript Strict Check | `npm.cmd run typecheck` (`tsc --noEmit`) | 0 type errors | Exit code 0, 0 errors | Verified post-Phase 6.1 edits | **PASS** |
| **T-02** Full Unit/Domain Suite | `npm.cmd test` (`tests/phase1..7.test.ts`) | 44/44 pass | 44/44 passed (486ms) | Verified post-Phase 6.1 edits | **PASS** |
| **T-03** Prototype String Removal Audit | Scanned `src/components/**` for `Demo Owner`, `MTC Enterprise (DEMO)`, `24,800`, `96.4%`, `MFA Wajib`, `Fasa 1 Staging` | 0 matches | 0 matches after cleanup | Verified via PowerShell `Select-String` | **PASS** |
| **T-04** Deployed Public & PDPA Routes | `node scripts/verify-deployment.mjs https://mtc-ai-marketing-hub.vercel.app` | All 6 public routes `200 OK` | `200 OK` on `/api/health`, `/api/entitlements`, `/privacy`, `/terms`, `/data-deletion`, `/api/compliance/meta-data-deletion` | Live HTTP response from Vercel | **PASS** |
| **T-05** Deployed Unauth Admin Guard | `GET /api/admin/*` on `https://mtc-ai-marketing-hub.vercel.app` without session | `401 Unauthorized` JSON | `401` on all 6 admin routes | Live HTTP response from Vercel | **PASS** |
| **T-06** Live Supabase Anon RLS Probe | REST query on all Phase 1–5 tables with anon key | `0` rows leaked | `0` rows returned (`200 OK`) | Verified against `rfmlxkkclestdklslelu.supabase.co` | **PASS** |

---

## 2. Authenticated Multi-Customer E2E & Cross-Tenant Gate (Pending Owner Test Accounts)

| Test Case | Action Required | Status |
|---|---|---|
| **E2E-01** Authenticated 2-Customer Cross-Tenant Isolation | Create 2 test accounts (`test-customer-a@mtc.local`, `test-customer-b@mtc.local`) in Supabase Auth and run `node scripts/verify-tenant-isolation.mjs` | **PENDING OWNER CREDENTIALS** |
| **E2E-02** Customer Registration -> Blank Brand (0/14) -> Save -> Refresh Persistence | Log in on `https://mtc-ai-marketing-hub.vercel.app/register`, verify 0/14 blank profile, save Brand Intelligence, refresh browser | **READY FOR OWNER UAT** |
| **E2E-03** Customer Manual Payment -> Super Admin Approve -> Credit Allocation -> Plan Sync | Submit payment ref in Customer App, approve in `/admin` -> `Revenue & Billing`, verify updated plan & credits in Customer App | **READY FOR OWNER UAT** |
| **E2E-04** Customer Support Ticket -> Super Admin Visibility & Reply | Submit ticket in Customer App, verify visibility in `/admin` -> `Support & Announcements` | **READY FOR OWNER UAT** |
