# MTC AI Marketing Hub — Phase 2 Implementation Checklist

**Phase 2 Goal:** Brand Intelligence Profile (Supabase persistence), 6 AI Staff Engine, Master Content & Master Image Engine (deterministic resizing at 0 extra credits), Approval Center, Atomic Credit Ledger, and Auth Security Hardening — targeting RM0 dev infrastructure cost.

---

## 1. Final Owner Decisions & Security Hardening
- [x] Update PRD V4.0, System Architecture & Roadmap: Super Admin MFA not mandatory (email/password + allowlist + rate limiting + password recovery + audit logs); Supabase Free/Cron/Edge Functions prioritized (Railway optional fallback).
- [x] Create incremental migration `supabase/migrations/0003_phase2_functions.sql` (non-destructive; ready to run in Supabase SQL Editor).
- [x] Implement server-side login rate limiter (`src/lib/auth/rate-limit.ts`) and password recovery flow (`/forgot-password`).
- [x] Implement reusable server-side authorization guards (`requireCustomerSession`, `requireSuperAdmin`).

## 2. Brand Intelligence Profile (Supabase Persistence)
- [x] Implement `/api/brand-profile` (`GET` & `PUT`) persisting all 5 sections, 14 required units, products, and content pillars to Supabase PostgreSQL (`brand_profile_versions`, `products`, `content_pillars`).
- [x] Enforce blank initial state (`0/14 = 0%`) for all newly registered customer workspaces.
- [x] Compute completeness percentage server-side from actual saved fields.
- [x] Connect Customer PWA `Profil & Bisnes` UI to load and save real Brand Intelligence data.

## 3. Six AI Staff Engine & Mandatory Guardrails
- [x] Implement modular AI Provider Adapter (`src/lib/ai/provider.ts`): Gemini free-tier adapter + clear `mock_adapter` fallback (never presenting mock output as real AI).
- [x] Implement all 6 AI Staff roles (`AI Manager`, `AI Copywriter`, `AI Designer`, `AI Reviewer`, `AI Analyst`, `AI Strategist`) using Brand Intelligence as shared context.
- [x] Enforce subscription access server-side: Starter RM49 (`manager` + `copywriter`), Business RM99 & Agency RM299 (all 6 AI Staff + Agency multi-brand).
- [x] Enforce mandatory system-level safety/compliance checks across all plans (cannot be disabled).

## 4. Master Content & Master Image Engine
- [x] Enforce maximum **2 Master Content cycles per brand per day** (morning & evening) + monthly subscription quotas server-side.
- [x] Generate 1 Master Topic + platform-adapted captions (FB Page, Threads, Instagram, TikTok, Telegram; FB Personal & Group flagged as manual tasks).
- [x] Generate 1 Master Image per cycle and deterministically resize for `1:1`, `4:5`, `9:16`, `16:9` preserving safe zones at **0 extra image credits**.
- [x] Store generated Master Image & resized derivatives in Supabase Private Storage (`brand-media/{workspace_id}/...`) when configured.

## 5. Approval Center & Atomic Credit Ledger
- [x] Implement `/api/content/generate` with atomic credit `reserve → settle / refund` on failure and duplicate `request_id` prevention.
- [x] Implement `/api/approvals` (`GET`, `POST`, `PATCH`) supporting Preview, Edit (invalidates prior approval via new immutable revision & `content_hash`), Approve, Reject, and approval history.
- [x] Confirm live social media publishing remains strictly **OFF** during Phase 2.

## 6. Testing & Verification
- [x] Automated Phase 2 tests (`tests/phase2.test.ts` + `tests/phase1.test.ts` — **12/12 passing**).
- [x] `npm run typecheck`, `npm test`, and `npm run build` pass with 0 errors.
- [x] Update `PROJECT_STATUS.md` and report findings in Bahasa Melayu.
