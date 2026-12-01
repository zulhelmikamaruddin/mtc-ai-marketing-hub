# MTC AI Marketing Hub — Official Social Media API Setup Guide

**Purpose:** Step-by-step owner instructions to configure official developer apps, OAuth permissions, and credentials before activating live public publishing.  
**Current Mode:** `mock_adapter` (RM0 cost; no live public posting active during Phase 3 development).

---

## 1. OAuth Callback URLs (Configure in Each Developer Portal)
Replace `https://YOUR_VERCEL_DOMAIN` with your actual Vercel Staging/Production URL:
- **Threads:** `https://YOUR_VERCEL_DOMAIN/api/oauth/threads/callback`
- **Facebook Page:** `https://YOUR_VERCEL_DOMAIN/api/oauth/facebook_page/callback`
- **Instagram Professional:** `https://YOUR_VERCEL_DOMAIN/api/oauth/instagram_pro/callback`
- **TikTok Business:** `https://YOUR_VERCEL_DOMAIN/api/oauth/tiktok/callback`

*(For local testing: `http://localhost:3000/api/oauth/{provider}/callback`.)*

---

## 2. Platform-by-Platform Developer Setup

### A. Threads API (Recommended First Live Proof of Concept)
- **Developer Portal:** `https://developers.facebook.com/` (Meta for Developers)
- **Required Account:** Meta Developer account + public Threads profile linked to Instagram.
- **Required Permissions (Scopes):**
  - `threads_basic`
  - `threads_content_publish`
  - `threads_manage_insights` *(for Phase 5 analytics)*
- **App Review & Sandbox:**
  - In Development Mode, only App Roles (Admins/Testers) can authorize and publish.
  - Public multi-tenant SaaS access requires **Meta App Review** with screencast demonstrating explicit owner consent and manual approval before publish.
- **Free-Tier / Rate Limits:** Free API access; subject to Meta per-user publishing quotas (e.g. 250 posts / 24h per Threads profile).
- **Credentials Needed from Owner:** `META_APP_ID`, `META_APP_SECRET`.

### B. Facebook Page API
- **Developer Portal:** `https://developers.facebook.com/` (same Meta App or dedicated Business App)
- **Required Account:** Facebook Page (Admin/Task access). **Note:** Facebook Personal Profiles and Facebook Groups are NOT eligible for automated posting and remain **manual publishing tasks** in MTC Hub.
- **Required Permissions (Scopes):**
  - `pages_show_list`
  - `pages_manage_posts`
  - `pages_read_engagement`
- **App Review & Sandbox:** Requires Meta Business Verification + App Review for public customers.
- **Credentials Needed from Owner:** `META_APP_ID`, `META_APP_SECRET`.

### C. Instagram Professional API
- **Developer Portal:** `https://developers.facebook.com/`
- **Required Account:** Instagram **Business** or **Creator** (Professional) account linked to a Facebook Page. Personal IG accounts are not supported by Meta's publishing API.
- **Required Permissions (Scopes):**
  - `instagram_basic`
  - `instagram_content_publish`
  - `instagram_manage_insights`
- **Media Requirements:** Publicly reachable HTTPS image/video URL during container creation (short-lived signed Supabase Storage URL). Supports `1:1`, `4:5`, `9:16`.
- **App Review & Sandbox:** Meta App Review required for external customer accounts.
- **Credentials Needed from Owner:** `META_APP_ID`, `META_APP_SECRET`.

### D. TikTok Business Content Posting API
- **Developer Portal:** `https://developers.tiktok.com/`
- **Required Account:** TikTok Developer account + TikTok Business/Creator account.
- **Required Permissions (Scopes):**
  - `user.info.basic`
  - `video.publish` / `video.upload` (or photo post flow where eligible)
- **App Review & Sandbox Restrictions:**
  - **Strict Audit Required:** Unaudited TikTok apps can ONLY post to **private / self-only** visibility on sandbox test accounts.
  - Static images do NOT automatically qualify as TikTok video posts; enable TikTok live publishing ONLY after TikTok Content Posting Audit approval.
- **Credentials Needed from Owner:** `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`.

### E. Telegram Channel Bot API (Strictly Separate from Telegram AI PA Bot)
- **Developer Tool:** `@BotFather` inside Telegram.
- **Setup Steps:**
  1. Create a dedicated publishing bot (or customer connects their own channel bot) separate from `@MTCAIMarketingPABot`.
  2. Add the bot as **Administrator** to the target Telegram Channel with **Post Messages** permission.
  3. Provide the Channel `@username` (or numeric `-100...` chat ID) and Bot Token inside MTC Hub (encrypted at rest via `AES-256-GCM`).
- **App Review:** None required! Free Telegram Bot API (subject to Telegram anti-spam & rate limits).

### F. Facebook Personal & Facebook Groups (Manual Policy)
- **Policy:** No automated posting, no browser automation, no password/cookie harvesting.
- **Workflow in MTC Hub:** Owner approves content → MTC Hub creates a `manual_required` task → Owner copies platform caption, downloads resized asset, posts manually on Facebook, and marks task as manually completed (never marked API-confirmed).

---

## 3. AI Provider Verification (Gemini Text vs Image)
- **Text Generation (`gemini-2.0-flash`):** Eligible for Google AI Studio **Free Tier** (`GEMINI_API_KEY` server-only). Subject to free-tier RPM/RPD limits.
- **Image Generation (`imagen-3.0-generate`):** Requires separate paid Google Cloud / Gemini billing entitlement. **Do NOT assume a free text API key includes free image generation.** MTC Hub keeps image generation strictly on `mock_adapter` (RM0 deterministic safe-zone SVG composer) unless `ALLOW_PAID_IMAGE_AI=true` is explicitly authorized by the owner.

---

## 4. RM0 Free-Tier Supabase Cron Setup (Phase 3 Scheduling)
1. Deploy `supabase/functions/dispatch-due-posts/index.ts` to Supabase Edge Functions (Free Tier).
2. Set Edge Function secrets: `APP_URL` (your Vercel URL) and `WORKER_SERVICE_TOKEN` (same random secret as in Vercel env vars).
3. Enable `pg_cron` & `pg_net` in Supabase Dashboard and schedule a 5-minute cron calling `dispatch-due-posts`.
4. **Railway** remains an optional fallback only if high-volume queues later exceed Supabase Free Tier limits.
