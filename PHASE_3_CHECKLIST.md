# MTC AI Marketing Hub — Phase 3 Implementation Checklist

**Phase 3 Goal:** Official Social Media API Connectors (mock-safe until credentials approved), Encrypted Credential Storage, Free-Tier Event-Driven Scheduling (Supabase Cron + Edge Function), Publishing Manager, and Super Admin Emergency Pause / Queue Monitoring — at RM0 dev cost.

---

## 1. Pre-Phase 3 Live Verification Gate
- [x] Verified live Supabase RLS against `rfmlxkkclestdklslelu.supabase.co` — **0 rows leaked** across all 12 sensitive tenant and admin tables.
- [x] Verified Phase 1 & Phase 2 automated test suite (`12/12` passing).

## 2. Database & RM0 Scheduling Infrastructure
- [x] Created incremental SQL migration `supabase/migrations/0004_phase3_publishing.sql` (non-destructive): `social_api_error_logs`, `publish_jobs.adapter_mode`, `manual_completed_at`, owner RLS policies, and atomic `claim_due_publish_jobs()` (`FOR UPDATE SKIP LOCKED` + `emergency_global_pause` guard).
- [x] Created Supabase Edge Function `supabase/functions/dispatch-due-posts/index.ts` for RM0 event-driven Cron triggering.
- [x] Created protected `/api/cron/publish` dispatcher (`WORKER_SERVICE_TOKEN`, atomic claiming, exponential backoff, `unknown_outcome` reconciliation, error logging).

## 3. Credential Encryption & Official Social Connectors
- [x] Implemented `AES-256-GCM` server-side encryption (`src/lib/security/crypto.ts`).
- [x] Implemented official connector capability matrix & pre-dispatch eligibility gate (`src/lib/connectors/index.ts`) covering Threads, Facebook Page, Instagram Pro, TikTok, Telegram Channel, and Manual-only FB Personal / FB Group.
- [x] Separated Gemini Text vs Image capabilities (`getAiProviderCapabilities()` in `src/lib/ai/provider.ts`).
- [x] Implemented `/api/social-accounts` (`GET`, `POST`, `PATCH`) enforcing subscription limits (`3 / 10 / 50`), token expiry health, and zero secret exposure.
- [x] Implemented `/api/oauth/[provider]/callback` skeleton.

## 4. Publishing Manager & Super Admin Controls
- [x] Implemented `/api/publishing/jobs` (`GET`, `POST`, `PATCH`) enforcing explicit owner approval + revision hash match + unique `idempotency_key` + manual task completion + safe retry.
- [x] Implemented `/api/admin/publishing` (`GET`, `POST`) protected by `requireSuperAdmin()` for persisted Global Emergency Pause, workspace automation pause/resume, queue monitoring, failed jobs, error logs, and audit logs.
- [x] Wired `CustomerApp.tsx` and `SuperAdminApp.tsx` to Phase 3 APIs while preserving 100% of approved UI/UX.

## 5. Documentation & Testing
- [x] Created `SOCIAL_API_SETUP_GUIDE.md` with step-by-step developer portal, scope, callback URL, and App Review instructions.
- [x] Updated `SYSTEM_ARCHITECTURE.md` and `PROJECT_STATUS.md`.
- [x] Run Phase 3 automated test suite (`tests/phase3.test.ts` + Phase 1 & 2 — **20/20 passing**), `npm run typecheck`, and `npm run build`.
- [ ] Owner runs `0004_phase3_publishing.sql` in Supabase SQL Editor and signs off Phase 3.
