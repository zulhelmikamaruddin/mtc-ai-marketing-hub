# MTC AI Marketing Hub — Phase 4 Implementation Checklist

**Phase 4 Goal:** Telegram AI Marketing PA, Multi-Bot Pool (default 100 customers/bot), 10-Minute Hashed Deep-Link Onboarding, Synchronized Inline Approval Workflow, Automated Notifications, and Super Admin Telegram Bot Management — at **RM0/month**.

---

## 1. Final Phase 3 Verification
- [x] Confirmed `0004_phase3_publishing.sql` executed cleanly in Supabase (`social_api_error_logs` verified live & RLS-protected with `0` anon rows).
- [x] Verified mock-safe publishing adapters remain active (no live public posting).

## 2. Database & Multi-Bot Pool Infrastructure
- [x] Created incremental SQL migration `supabase/migrations/0005_phase4_telegram_pa.sql` (non-destructive): `telegram_outbound_queue` (unique `idempotency_key`), `telegram_bot_error_logs` (RLS admin-only), owner RLS policies on `telegram_links` & `telegram_link_tokens`, `webhook_status`, `relink_required`, and atomic `allocate_telegram_pa_bot()`.
- [x] Implemented bot pool selector, 10-min single-use hashed linking tokens, timing-safe webhook secret verification, notification idempotency keys, and per-user/per-bot rate limiting (`src/lib/telegram/bot-pool.ts`).

## 3. Customer Linking, PA Engine & Approval Sync
- [x] Implemented `/api/telegram/link` (`GET`, `POST`, `PATCH`, `DELETE`): 10-min deep links, disconnect/reconnect, PA personalization, notification preferences, and authorized Agency multi-brand switching.
- [x] Implemented `/api/webhooks/telegram/[botId]` (`POST`): secret header verification, `(bot_id, update_id)` deduplication, strict private-chat-only enforcement, `/start <token>` atomic binding, inline approval callbacks synchronized to Supabase `approvals` & `content_revisions`, deterministic 0-credit commands, and bounded 1-credit AI chat using Brand Intelligence Profile.
- [x] Implemented all 11 automated notification & summary templates (`src/lib/telegram/pa-engine.ts`) distinguishing actual vs simulated/N/A metrics.

## 4. Super Admin Telegram Management & UI Integration
- [x] Implemented `/api/admin/telegram` (`GET`, `POST`) protected by `requireSuperAdmin()`: register bot (AES-256-GCM encrypted token & webhook secret, never exposed), capacity/status controls, safe customer reassignment (`relink_required = TRUE`), failed message retry, and mandatory audit logging.
- [x] Wired Customer PWA (`AI Marketing PA`) and Super Admin PWA (`Telegram AI Marketing PA`) to Phase 4 APIs preserving 100% of approved UI/UX.

## 5. Documentation & Testing
- [x] Created `TELEGRAM_PA_SETUP_GUIDE.md` & `PHASE_4_CHECKLIST.md`; updated `SYSTEM_ARCHITECTURE.md`, `PRD_V4.md`, and `PROJECT_STATUS.md`.
- [x] Run Phase 4 automated test suite (`tests/phase4.test.ts` + Phases 1–3 — **26/26 passing**), `npm run typecheck`, and `npm run build`.
- [x] Owner ran `0005_phase4_telegram_pa.sql` in Supabase SQL Editor (**Confirmed: `Success. No rows returned`**).
- [ ] Owner signs off Phase 4 to proceed to Phase 5.
