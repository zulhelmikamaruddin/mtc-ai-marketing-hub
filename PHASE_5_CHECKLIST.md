# MTC AI Marketing Hub — Phase 5 Implementation Checklist

**Phase 5 Goal:** Subscription Lifecycle, Zero-Cost Manual Payment Activation, Revenue & AI Cost Analytics, Customer Marketing Analytics, Support & Announcements, and Full 13-Module Super Admin Operations — at **RM0/month** during development.

---

## 1. Final Phase 4 Verification
- [x] Confirmed `0005_phase4_telegram_pa.sql` executed cleanly in Supabase (`Success. No rows returned`) and verified `PHASE4_RLS_LEAKS=0` across all 9 Phase 4 & 5 tables via live anon REST check.
- [x] Verified Telegram PA, AI image, and social publishing adapters remain in `mock_adapter` mode (RM0/month).
- [x] Recorded remaining live staging verification items (2-customer authenticated RLS accounts, `@BotFather` token, Meta/TikTok OAuth credentials, commercial Vercel/gateway upgrade) for Phase 7.

## 2. Database Migration & RLS
- [x] Created incremental non-destructive SQL migration `supabase/migrations/0006_phase5_billing_analytics_admin.sql`:
  - `manual_payment_submissions` (unique `payment_reference`, owner insert pending-only RLS, admin review RLS)
  - `subscription_history` (immutable lifecycle log + RLS)
  - `cost_ledger` (admin-only infrastructure/payment/provider cost log + RLS)
  - `payment-receipts` private storage bucket (owner + Super Admin RLS)
  - `grant_monthly_credits_atomic()` RPC (idempotent `FOR UPDATE` monthly credit grant; prevents duplicate allocation and preserves existing credits)
  - Super Admin RLS policies across all 13 operational modules (`is_verified_super_admin()` without mandatory TOTP)
  - Default `manual_payment_instructions` & `ai_cost_alerts` system settings

## 3. Subscription, Manual Payment & Analytics Engines
- [x] Implemented `src/lib/billing/subscriptions.ts` (activation, renewal, expiry detection, upgrade/downgrade without silent deletion/overwriting, cancellation, suspension, Agency shared quotas, manual payment validation, and blocked paid-gateway adapter).
- [x] Implemented `src/lib/analytics/business-metrics.ts` (MRR/ARR vs actual collected revenue, pending/refund/churn tracking, AI actual vs estimated vs `mock_zero` costs, contribution margin, configurable spending cap alerts).
- [x] Implemented `src/lib/analytics/marketing-metrics.ts` (strict `N/A` preservation, explicit engagement denominator, AI Analyst & AI Strategist context summaries).

## 4. Customer & Super Admin APIs (All 13 Modules)
- [x] Customer APIs: `/api/billing/subscription`, `/api/analytics/marketing`, `/api/support`.
- [x] Super Admin APIs: `/api/admin/customers`, `/api/admin/billing`, `/api/admin/operations`, `/api/admin/support` (alongside `/api/admin/overview`, `/api/admin/publishing`, `/api/admin/telegram`).
- [x] Wired Customer PWA (`Analytics`, `Account & Plan`, `Help & Support`) and Super Admin PWA (`Revenue & Billing`, `AI Usage & Cost`, `Support & Announcements`, `Security & System Settings`) preserving 100% of approved mobile-first UI/UX.

## 5. Documentation & Testing
- [x] Created `PHASE_5_CHECKLIST.md`, `BILLING_SETUP_GUIDE.md`, and `BUSINESS_METRICS_GUIDE.md`.
- [x] Updated `PROJECT_STATUS.md`, `SYSTEM_ARCHITECTURE.md`, `DATABASE_PLAN.md`, and `references/PRD_V4.md`.
- [x] Run Phase 5 automated test suite (`tests/phase5.test.ts` + Phases 1–4 — **35/35 passing**), `npm run typecheck` (0 errors), and `npm run build` (**30/30 routes**).
- [x] Owner ran `0006_phase5_billing_analytics_admin.sql` in Supabase SQL Editor (**Confirmed: `Success. No rows returned`**).
- [ ] Owner signs off Phase 5 to proceed to Phase 6.
