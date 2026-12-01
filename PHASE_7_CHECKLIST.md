# MTC AI Marketing Hub — Phase 7 Beta Testing & Production Deployment Checklist

**Phase 7 Goal:** Controlled 4-stage rollout from internal Owner UAT to public commercial SaaS launch — keeping RM0/month during internal staging and enabling paid/live services only upon explicit Owner sign-off.

---

## Pre-Flight Engineering Deliverables (Completed)
- [x] Malaysia PDPA Privacy Policy (`/privacy`), Terms of Service (`/terms`), and Data Deletion Instructions (`/data-deletion`) published as public routes.
- [x] Official Meta Data Deletion Callback API (`/api/compliance/meta-data-deletion`) implemented for Facebook/Instagram/Threads App Review.
- [x] `vercel.json` configured for Next.js in Singapore (`sin1`) region for lowest latency to Malaysia & Supabase.
- [x] `supabase/cron/0008_phase7_cron_schedules.sql` prepared (commented safely until Stage 1 live publishing sign-off).
- [x] Automated Deployment Smoke-Test Verifier (`scripts/verify-deployment.mjs`) & Phase 7 unit tests (`tests/phase7.test.ts`).
- [x] Complete step-by-step Bahasa Melayu `DEPLOYMENT_GUIDE.md`.

---

## Stage 1 — Internal Owner & Staging Deployment (RM0)
- [ ] Push repository to private GitHub repo and import into Vercel (`sin1` region).
- [ ] Configure server-side environment variables in Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`).
- [ ] Run `node scripts/verify-deployment.mjs https://<your-staging-url>` and confirm `ALL_SMOKE_CHECKS_PASSED`.
- [ ] Create 2 test customer accounts in Supabase Auth and run `node scripts/verify-tenant-isolation.mjs` -> `ALL_CHECKS_PASSED`.
- [ ] Owner tests full flow: Login -> Brand Intelligence (0% -> 100%) -> Generate Master Content -> Approval Center -> Manual Payment Reference -> Super Admin Approval.

## Stage 2 — Closed Beta (5–10 Invited Customers)
- [ ] Connect `@MTCAIMarketingPABot` via `@BotFather` and register encrypted token in Super Admin Console.
- [ ] Deploy Supabase Edge Function `dispatch-due-posts` and activate `0008_phase7_cron_schedules.sql`.
- [ ] Complete Threads / Facebook Page / Instagram Professional App Review using `/privacy`, `/terms`, and `/api/compliance/meta-data-deletion`.
- [ ] Collect real unit economics (`ai_runs.actual_cost_myr` vs `cost_ledger`).

## Stage 3 — Paid Beta (Commercial Hosting Upgrade)
- [ ] Upgrade Vercel Hobby -> **Vercel Pro** (or approved commercial host) & Supabase Free -> **Supabase Pro** (automated daily backups & 100 GB storage).
- [ ] Set real bank/DuitNow QR details in Super Admin `manual_payment_instructions` (or enable approved Malaysia payment gateway via `ALLOW_LIVE_PAYMENT_GATEWAY=true`).

## Stage 4 — Public Production Launch
- [ ] Attach custom production domain with HTTPS/HSTS.
- [ ] Verify Emergency Global Pause & Paid AI Kill Switch drill.
- [ ] Owner final production go-live sign-off.
