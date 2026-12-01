# MTC AI Marketing Hub — Phase 7 Production Readiness Checklist

**Current Status:** **NOT YET PRODUCTION-LIVE** (All external publishing, Telegram live bots, paid AI, and paid payment gateways remain disabled at RM0/month).

---

## 1. Infrastructure & Commercial Hosting
- [ ] **Supabase Production Configuration:** Run `0007_phase6_security_reliability.sql`, complete 2-customer authenticated RLS verification (`node scripts/verify-tenant-isolation.mjs`), and upgrade to **Supabase Pro** before commercial launch for automated daily backups.
- [ ] **Vercel / Commercial Hosting:** Vercel Hobby/Free is for non-commercial development/staging only. Upgrade to **Vercel Pro** (or approved commercial Node host) before accepting paid commercial traffic.
- [ ] **Domain & HTTPS:** Attach custom production domain with enforced HTTPS and HSTS.
- [ ] **Environment Variables (Server-Side Only):** Set `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY` (64-hex AES-256), `CRON_SECRET`, and `NEXT_PUBLIC_APP_URL` in production host (never in Git).

## 2. Scheduler & Event-Driven Workers
- [ ] **Supabase Edge Function Deployment:** Deploy `supabase/functions/dispatch-due-posts/index.ts`.
- [ ] **Supabase Cron Deployment:** Configure `pg_cron` schedule to call `dispatch-due-posts` and `recover_expired_publish_leases()` every 5 minutes (event-driven, zero idle polling cost).

## 3. AI Providers
- [ ] **Gemini Text Provider:** Verify `GEMINI_API_KEY` free-tier / paid quota limits and test live `gemini-2.0-flash` generation.
- [ ] **AI Image Provider:** Verify pricing and obtain explicit Owner approval before setting `ALLOW_PAID_AI_PROVIDERS=true` and `ALLOW_PAID_IMAGE_AI=true`.

## 4. Official Social Media APIs & Platform Reviews
- [ ] **Threads API:** Configure Meta App credentials, OAuth callback, and run 1 owner-approved live proof-of-concept post.
- [ ] **Facebook Page API:** Complete Meta App Review (`pages_manage_posts`, `pages_read_engagement`).
- [ ] **Instagram Professional API:** Complete Meta App Review (`instagram_content_publish`, `instagram_basic`).
- [ ] **TikTok API:** Complete TikTok Developer App eligibility & audit review (Content Posting API).
- [ ] **Telegram Channel Publishing Bot:** Document setup for customer-owned channel bot tokens (strictly separate from PA bot).
- [ ] **Facebook Personal & Groups:** Keep strictly manual (copy caption + download image).

## 5. Telegram AI Marketing PA
- [ ] **Official PA Bot (`@MTCAIMarketingPABot`):** Create via `@BotFather`, register encrypted token & webhook secret in Super Admin Console, register HTTPS webhook, and enable `LIVE_TELEGRAM_PA_ENABLED=true`.

## 6. Billing, Legal & Data Governance
- [ ] **Manual Payment Configuration:** Super Admin sets real bank/DuitNow QR details in `system_settings.manual_payment_instructions`.
- [ ] **Optional Payment Gateway:** Keep disabled until Owner chooses provider (Billplz / ToyyibPay / CHIP / Stripe) and sets `ALLOW_LIVE_PAYMENT_GATEWAY=true`.
- [ ] **Privacy Policy & Terms of Service:** Publish Malaysia PDPA-compliant Privacy Policy and Terms of Service pages (mandatory for Meta/TikTok App Reviews).
- [ ] **Customer Data Deletion & Retention:** Implement/publish Meta Data Deletion Callback URL and 30-day media retention policy.
