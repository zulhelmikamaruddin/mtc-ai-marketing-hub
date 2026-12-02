# MTC AI Marketing Hub — Full Frontend & Backend Audit (Phase 6.1)

**Audit Date:** 2 December 2026  
**Deployed URL Audited:** `https://mtc-ai-marketing-hub.vercel.app`  
**Core Principle:** `REAL DATA. REAL FUNCTION. REAL AUTOMATION. NO FAKE DATA.`

---

## 1. Root Cause Summary

1. **Prototype Initializers Still Active:** `CustomerApp.tsx` initialized React state from `buildInitialCustomerState()` (`src/components/customer/customerData.ts`) and `SuperAdminApp.tsx` initialized from `buildInitialAdminData()` (`src/components/admin/adminData.ts`).
2. **Empty-Array Fallback Bug:** Several `useEffect` loaders checked `if (data.length > 0)` before calling `setState(...)`, causing empty real Supabase tables to keep displaying hardcoded dummy rows instead of `0` / empty states.
3. **Silent Error Swallowing:** `catch {}` blocks silently hid API errors and left prototype data on screen instead of showing a visible error state + Retry button.
4. **Unwired Existing APIs:** `/api/social-accounts`, `/api/approvals`, `/api/admin/customers`, and `/api/admin/overview` already existed in the backend, but `CustomerApp.tsx` and `SuperAdminApp.tsx` were not reading/mutating them.

---

## 2. Complete Screen-by-Screen Integration Audit

| Module | Screen | Source File | Current Data Source (Before Fix) | Required Supabase Table / API | Status Before Fix | Required Fix |
|---|---|---|---|---|---|---|
| **Customer** | Home / Dashboard | `CustomerApp.tsx`, `customerData.ts` | Hardcoded `MTC Enterprise (DEMO)`, fake `usage` (`45/45/250`), fake `contentItems` & `publishJobs` | `/api/brand-profile`, `/api/billing/subscription`, `/api/approvals`, `/api/publishing/jobs`, `/api/social-accounts` | Prototype fallback | Start empty/loading; hydrate strictly from live APIs; show `0` & empty states |
| **Customer** | Brand Intelligence (5 sections / 14 units) | `CustomerApp.tsx`, `customerData.ts` | Pre-filled `MTC Enterprise (DEMO)` & `MTC Academy Pro (DEMO)` until API responds | `brand_profile_versions`, `products`, `content_pillars` via `/api/brand-profile` | Partial (demo flash + silent catch) | Remove demo brands; start blank `0/14 (0%)`; show error/retry on failure |
| **Customer** | Content Studio & Master Image | `CustomerApp.tsx`, `customerData.ts` | 3 fake `contentItems` (`cnt-101`..`cnt-103`) | `master_contents`, `content_revisions`, `brand_assets` via `/api/content/generate` & `/api/approvals` | Partial (generate wired, list fake) | Load real `masters` & `revisions` from `/api/approvals`; remove fake items |
| **Customer** | Approval Center | `CustomerApp.tsx` | Local state mutation only on fake items | `approvals`, `content_revisions` via `GET/POST/PATCH /api/approvals` | Disconnected | Wire Approve/Reject/Edit buttons to `/api/approvals` and persist in Supabase |
| **Customer** | Publishing Manager & Calendar | `CustomerApp.tsx`, `customerData.ts` | 5 fake `publishJobs` (`job-901`..`job-905`), only replaced when `jobs.length > 0` | `publish_jobs` via `/api/publishing/jobs` | Partial (empty DB showed fake jobs) | Always set state from API (`[]` when empty); wire Retry to `/api/publishing/jobs` |
| **Customer** | Social Media Accounts | `CustomerApp.tsx`, `customerData.ts` | 8 fake `socialAccounts` (`acc-1`..`acc-8`) | `social_accounts` via `GET/POST/PATCH /api/social-accounts` | Disconnected | Hydrate from `/api/social-accounts`; wire Connect/Disconnect/Reconnect |
| **Customer** | Analytics Tab | `CustomerApp.tsx` | Hardcoded `24,800`, `1,240`, `+86`, `96.4%` fallback | `metric_snapshots`, `publish_jobs` via `/api/analytics/marketing` | Partial (demo fallback) | Remove all hardcoded numbers; display `N/A` when no live metrics exist |
| **Customer** | AI Marketing PA | `CustomerApp.tsx`, `customerData.ts` | Fake `telegramMessages` (`Views: 9,050`), hardcoded `telegramConnected = true` | `telegram_links`, `pa_preferences` via `/api/telegram/link` | Partial | Hydrate actual link status (`false` if unlinked) & `pa_preferences` from `/api/telegram/link` |
| **Customer** | Usage & Quota / Account & Plan | `CustomerApp.tsx`, `customerData.ts` | Fake `creditLedger` (`650`) & `currentPlanId = 'business'` | `subscriptions`, `credit_ledger`, `manual_payment_submissions` via `/api/billing/subscription` | Partial | Remove fake ledger; show actual balances (`0` if none), actual plan & payment history |
| **Customer** | Support & Announcements | `CustomerApp.tsx` | Connected in Phase 5, but silent `catch {}` | `support_tickets`, `announcements` via `/api/support` | Partial | Add visible loading/empty/error states |
| **Super Admin** | 1. Dashboard | `SuperAdminApp.tsx`, `adminData.ts` | 6 fake customers (`CUST-1001`..`CUST-1008`), fake MRR/ARR | `/api/admin/overview`, `/api/admin/customers`, `/api/admin/billing`, `/api/admin/health` | Prototype data | Remove all dummy customers/workspaces; compute KPIs strictly from live Supabase rows |
| **Super Admin** | 2. Customer Management | `SuperAdminApp.tsx`, `adminData.ts` | 6 fake customers; mutations only updated local React state | `profiles`, `subscriptions`, `credit_ledger` via `GET/POST /api/admin/customers` | Disconnected | Load real customers from `/api/admin/customers`; wire Suspend/Activate/Extend/Credit Adjust |
| **Super Admin** | 3. Workspace Management | `SuperAdminApp.tsx`, `adminData.ts` | 7 fake workspaces (`WS-9001`..`WS-9007`) | `workspaces` via `GET/POST /api/admin/customers` | Disconnected | Load real workspaces; wire Pause/Resume automation to `/api/admin/customers` |
| **Super Admin** | 4. Reports & Analytics | `SuperAdminApp.tsx`, `adminData.ts` | Computed from fake `customers` & `workspaces` | `/api/admin/billing`, `/api/admin/operations`, `/api/admin/customers` | Prototype data | Compute strictly from real DB records (or `0` / `N/A`) |
| **Super Admin** | 5. Subscription & Plans | `SuperAdminApp.tsx`, `adminData.ts` | Static `PLAN_CATALOG` only | `plan_versions` via `/api/admin/customers` | Static only | Display actual `plan_versions` from Supabase |
| **Super Admin** | 6. Revenue & Billing | `SuperAdminApp.tsx`, `adminData.ts` | Fell back to fake `INV-9401`..`INV-9399` when `manualPayments.length === 0` | `manual_payment_submissions`, `billing_events` via `/api/admin/billing` | Partial (empty DB showed fake invoices) | Remove fake transactions; show clean empty state when 0 payments exist |
| **Super Admin** | 7. AI Usage & Cost | `SuperAdminApp.tsx` | Connected in Phase 5 | `ai_runs`, `cost_ledger` via `/api/admin/operations` | Connected | Ensure error/loading states visible |
| **Super Admin** | 8. AI Staff Management | `SuperAdminApp.tsx`, `adminData.ts` | Hardcoded `aiRoles`; toggle did NOT call backend | `ai_roles` via `GET/POST /api/admin/operations` | Disconnected | Hydrate `ai_roles` from `/api/admin/operations`; wire toggle to `POST /api/admin/operations` |
| **Super Admin** | 9. Social API Management | `SuperAdminApp.tsx`, `adminData.ts` | Hardcoded `142`, `118`, `136`, `64`, `89` accounts | `social_accounts` via `/api/admin/publishing` | Prototype data | Compute actual account counts per provider from `/api/admin/publishing` (`0` if none) |
| **Super Admin** | 10. Automation & System Health | `SuperAdminApp.tsx` | Connected in Phase 6 | `/api/admin/health` | Connected | Remove fake `systemQueues` fallback; show real error state if API fails |
| **Super Admin** | 11. Telegram AI Marketing PA | `SuperAdminApp.tsx`, `adminData.ts` | Fell back to fake `BOT-01 (84/100)` & `BOT-02 (42/100)` when DB had 0 bots | `telegram_pa_bots` via `GET/POST /api/admin/telegram` | Partial (empty DB showed fake bots) | Always set `telegramBots` from API (`[]` when empty); wire Pause/Resume to `/api/admin/telegram` |
| **Super Admin** | 12. Support & Announcements | `SuperAdminApp.tsx`, `adminData.ts` | Rendered `init.announcements` & `init.tickets` (`TKT-304`, `ANN-12`) instead of `liveSupport`! | `support_tickets`, `announcements` via `GET/POST /api/admin/support` | Bug (fetched but never rendered!) | Render real `liveSupport.tickets` & `liveSupport.announcements`; wire Reply & Publish |
| **Super Admin** | 13. Security & System Settings | `SuperAdminApp.tsx`, `adminData.ts` | Hardcoded `AUD-01` audit log; never loaded `admin_audit_logs` from DB | `system_settings`, `admin_audit_logs` via `/api/admin/operations` | Partial | Hydrate real `auditLogs` from `/api/admin/operations`; confirm MFA is optional |

---

## 3. Deployed Production Environment Verification (`https://mtc-ai-marketing-hub.vercel.app`)
- Live smoke test (`node scripts/verify-deployment.mjs https://mtc-ai-marketing-hub.vercel.app`): **PASSED** (`ALL_SMOKE_CHECKS_PASSED` — all 6 public routes `200 OK`, all 6 `/api/admin/*` routes `401 Unauthorized`, Meta Data Deletion POST `200 OK`).
- Supabase migrations `FULL_SCHEMA_ALL_PHASES.sql` + `0003` + `0004` + `0005` + `0006` + `0007`: **All executed cleanly on `mtcaimarketing`**.
