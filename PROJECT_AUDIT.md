# MTC AI Marketing Hub — Project Audit Report

**Date:** 1 December 2026  
**Auditor:** Lead Full-Stack Software Engineer & Technical Architect  
**Source of Truth:** Master PRD V4.0 (`references/PRD_V4.md` & `references/MTC_AI_Marketing_Hub_PRD_V4.pdf`)  
**Workspace Directory:** `C:\Users\suhai\.gemini\antigravity\scratch\mtc-ai-marketing-hub`

---

## 1. Inventory of Inspected Files & Missing Assets

### 1.1 Available Files Inspected
| File / Folder | Format | Size / Count | Role |
|---|---|---|---|
| `references/PRD_V4.md` | Markdown | 58.7 KB (458 lines) | Master PRD V4.0 (V4 amendments + V3 baseline + V1 historical appendix) |
| `references/MTC_AI_Marketing_Hub_PRD_V4.pdf` | PDF | 17.8 MB | Formatted Master PRD V4.0 with embedded screenshots |
| `references/prototype/*.jpg` | JPEG/WebP | 36 screenshots | Customer App Mobile PWA prototype visual references |
| `references/super_admin_prototype/*.webp` | WebP | 13 screenshots | Super Admin Mobile PWA prototype visual references |
| Uploaded screenshot (`media_1796133542821_c3759117.jpg`) | JPEG | 1 image | Super Admin Dashboard mobile preview |
| Inline Super Admin HTML source (provided in prompt) | Single-file HTML/CSS/JS | ~1,076 lines (pasted twice) | Super Admin Mobile PWA prototype (`Phase 2B` + 13 modules) |

### 1.2 Resolved & Open Assets (Updated 1 December 2026)
1. **Customer App Prototype Source Code (V2.2)** — **RECEIVED**. Single-file HTML/CSS/JS prototype (`MTC AI Marketing Hub • Customer PWA Prototype V2.2`) provided by Owner and verified against the 36 screenshots.
2. **Confirmed Owner Decisions:**
   - **Starter RM49:** Includes `AI Manager` + `AI Copywriter`; Master Image generation, automated deterministic resizing, and mandatory system-level safety/compliance checks remain available within Starter quota.
   - **Business RM99 & Agency RM299:** Include all 6 AI Staff.
   - **Hosting Split:** Vercel (frontend), Supabase (DB/Auth/Storage), **Railway** (planned durable background worker host for Phase 3+; NOT provisioned yet — validate costs & capacity in Phase 3).
3. **Active Workspace:** Project initialized under `C:\Users\suhai\.gemini\antigravity\scratch\mtc-ai-marketing-hub`.
4. **Production Credentials:** None activated yet (Phase 1 runs in Staging/Local dev mode with no live API writes).

---

## 2. Prototype Technology & Architecture Audit

### 2.1 Super Admin Prototype (Source Code Inspected)
- **Technology:** Single-file Vanilla HTML5 + CSS3 + Vanilla JavaScript (ES5/ES6 IIFE), zero external dependencies, `localStorage` persistence (`mtc_super_admin_phase2b_v1`) with in-memory fallback.
- **Visual System (Approved Tokens):**
  - Outer background `#04060A`, App background `#080B12`, Nav `#0B1020`
  - Glass cards `rgba(20, 27, 45, 0.88)` / `#141B2D`, Inputs `#090D16`
  - Accents: Neon Mint `#00EFA5` / `#36E6B2`, Violet `#8B5CF6`, Cyan `#22D3EE`, Amber `#F59E0B`, Danger `#FF426C`
  - Mobile-first `max-width: 430px` container, 5-tab fixed bottom navigation (`Dashboard`, `Pelanggan`, `Workspace`, `Laporan`, `Lainnya`).
- **Existing Implemented Screens & Modules (All 13 Present in Prototype):**
  1. **Dashboard:** MRR hero card, active/trial count, customer/workspace/automation issue summary, Global Emergency Pause toggle, 4 quick-action tiles.
  2. **Pengurusan Pelanggan (Customer Management):** 5 KPI filter pills, live search, plan filter chips, customer cards, dedicated Customer Details view, quota progress bars, 6 admin action modals with mandatory reason (Change Plan, Extend Subscription, Add Credits, Deduct Credits, Suspend, Reactivate), activity timeline.
  3. **Pengurusan Workspace (Workspace Management):** 5 KPI filter pills, search, plan/status/automation filters, workspace cards, dedicated Workspace Details view, Read-only 5-section Brand Intelligence status, 6 AI Staff role statuses (plan-aware), automation schedule & failed task details, resource usage bars, 5 admin action modals with mandatory reason (Pause Automation, Resume Automation, Suspend Workspace, Reactivate Workspace, Retry Failed Task), audit log.
  4. **Reports & Analytics (`Laporan` tab):** Daily/Weekly/Monthly period filter, simulated revenue/ARR/AI cost/margin/publish success cards, 5 official platform stats, demo export button.
  5. **Lainnya Menu (9 Sub-modules):**
     - Subscription & Plans (edit Starter/Business/Agency pricing & quotas)
     - Revenue & Billing (transaction list, status filter)
     - AI Usage & Cost (provider/model info, daily/monthly budget modal)
     - AI Staff Management (6 roles, prompt editor, locked AI Reviewer toggle)
     - Social API Management (5 official APIs health/expiry/rate limit)
     - Automation & System Health (5 queues, retry failed, global emergency pause)
     - Telegram AI Marketing PA (bot pool, add bot, capacity/allocation modal, pause/resume)
     - Support & Announcements (create announcement, reply to tickets)
     - Security & System Settings (2FA status, masked keys, maintenance mode toggle, global audit log, demo reset).

### 2.2 Customer App Prototype (Audited via 36 Screenshots)
- **Visual System:** Identical dark navy/mint/violet glassmorphism design language, 5-tab mobile bottom navigation (`Home`, `Content`, `Publish`, `Analytics`, `More`).
- **Existing Screens Identified:**
  1. **Home:** Greeting, workspace/plan badge, notifications bell, 4 KPI cards (`Posting`, `Views`, `Engagement`, `Followers`), AI Marketing PA quick card, `Jadual Hari Ini` timeline & approval shortcut.
  2. **Content:** `AI Content Studio` (Master Content / Master Image tabs, topic input, writing style, 5-platform selector, destination selector, Generate/Regenerate, deterministic Master Visual & Safe-Zone Resize 1:1 / 4:5 / 9:16 / 16:9 with 0 extra image credits) + `Approval` queue (platform preview, approve/edit/reject).
  3. **Publish:** `Publishing Manager` (Auto Posting status, Idempotency Guard indicator, per-platform & per-account toggles) + `Content Calendar`.
  4. **Analytics:** Period selector (`Hari Ini`, `7 Hari`, `30 Hari`), platform & account filters, 4 KPI cards, hourly chart, N/A missing-metric notice, AI Analyst & Strategist Insights, Export.
  5. **More (9 Items — Team & Access Correctly Removed):**
     - `Profil & Bisnes` (Brand Intelligence Profile: 5 collapsible sections, 14 required units [3+1+2+3+5], locked system guardrails, live role knowledge preview)
     - `AI Staff Management` (6 AI Staff roles)
     - `AI Automation Settings` (daily toggle, morning/evening time pickers, daily master/image counts, platforms)
     - `Social Media Accounts` (connected destinations, connect wizard)
     - `AI Marketing PA` (`Chat PA`, `Sambungan`, `Personalisasi`)
     - `Usage & Quota` (Master Content, Master Image, AI Chat Credits)
     - `Account & Plan` (Starter RM49, Business RM99, Agency RM299, invoices)
     - `Notification Settings`
     - `Help & Tentang MTC`

---

## 3. Gap Analysis: Prototypes vs Master PRD V4.0

### 3.1 Confirmed Discrepancies & Bugs in Prototypes
| Area | Prototype Behavior | PRD V4.0 Requirement | Severity |
|---|---|---|---|
| **Dashboard Workspace Count** | Displays `7 workspace aktif` using `wStats.total` even though `WS-9006` is `Digantung` (6 active). | Must use single source of truth query and distinguish Total vs Active workspaces. | High |
| **Emergency Pause Toggle UX** | Toggle appears OFF when scheduler is active (`emergencyGlobalPause: false`), causing visual ambiguity. | Bind toggle directly to persisted desired state and separate worker health indicator. | High |
| **Production Labels & Fake Health** | Displays `SUPER ADMIN PWA • COMPLETE`, `Phase 2B`, `SYS OK • 100%`, `DEMO PROTOTYPE V2.0`, `Reset Semua Data Simulasi`, `Welcome / Auth` shortcut. | Remove all demo badges, fake health, phase labels, and reset buttons in production builds. | High |
| **Missing CSS Utility** | `.grid-4` used in Add Credits modal (`preset-credit-amt`), not defined in CSS. | Define responsive grid properly in Tailwind CSS. | Low |
| **Reports Math & Margin** | Uses arbitrary `stats.mrr * 4.8` multiplier and labels `(rev - aiCost)/rev` as Gross Margin. | Define exact denominators/periods; `ARR = 12 × MRR`; Gross Margin must include actual infra/payment/FX costs or be labelled accurately; show `N/A` if unavailable. | High |
| **Plan Edits & Migration** | Editing a plan mutates live `PLANS` object immediately; changing customer plan overwrites credit balance silently. | Plan edits must be versioned with effective dates; plan change must show preview of effective date, entitlement impact, and billing implications without silent deletion. | High |
| **New Customer Blank State** | Customer prototype pre-fills Brand Intelligence to 100% with `Zulhelmi Kamaruddin` / `MTC Enterprise` and `8/10` social accounts. | New customers must start blank with clearly labelled examples only; connected destination count must be live and consistent across all screens. | High |

### 3.2 Missing Backend, Security & Operational Modules (Not in Static Prototypes)
1. **Authentication & RBAC/MFA:** Real Supabase Auth for Customer Workspace Owners + separate privileged Super Admin authentication with mandatory MFA.
2. **Multi-Tenant Database & RLS:** PostgreSQL schema with `workspace_id` isolation, Row Level Security (RLS), and server-side authorization.
3. **Server-Side Entitlements & Atomic Credit Ledger:** Transactional reserve/settle/release credit ledger (`credit_ledger`), preventing negative balances or concurrent overspend.
4. **AI Orchestration Engine:** Server-side Gemini API adapter, structured JSON schema validation, 6 role prompts, deterministic image resizing (Sharp/Canvas, 0 extra image credits), and cost accounting.
5. **Official Social Media Connectors:** OAuth 2.0 + encrypted token storage for Threads, Facebook Page, Instagram Professional, Telegram Channel, and TikTok (subject to approval), plus manual task workflow for FB Personal/Groups.
6. **Durable Queue & Idempotent Publishing Workers:** Separate always-on worker or managed queue (not browser timers), lease recovery, idempotency keys, retry/backoff, and reconciliation.
7. **Telegram AI Marketing PA Multi-Bot Pool:** Atomic customer-to-bot allocation (default 100/bot internal target), 10-minute hashed deep-link tokens, per-bot webhook secrets, update deduplication, and outbound throttling.
8. **Payment Gateway & Billing Webhooks:** Hosted checkout, signed webhook verification with event deduplication, subscription lifecycle (`trial`, `active`, `past_due`, `cancelled`, `expired`), and invoices.
9. **Observability, Backups & Incident Runbooks:** Real worker heartbeats, queue depth/age monitoring, dead-letter queues, automated DB backups (RPO 24h / RTO 4h), and audit logging.

---

## 4. Technical Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| **Missing Customer App Source Code** | Potential UI/UX drift if rebuilt solely from screenshots. | Request Customer App HTML/React export from owner before Phase 1 coding; lock shared design tokens. |
| **Meta / TikTok App Review Delays** | Blocks live publishing in Phase 3 (especially TikTok unattended publishing eligibility). | Start with Threads POC & staging mock adapters; initiate Meta/TikTok developer app submissions early in Phase 1/2. |
| **Vercel Serverless Limits for Durable Workers** | Vercel Hobby/Pro serverless functions have execution timeouts and limited cron granularity; unsuitable for long-running publishing workers or high-volume Telegram fan-out. | Deploy Next.js frontend/API on Vercel (commercial tier) and run durable queue workers on a dedicated always-on worker host (e.g., Railway / Fly.io / Render) backed by Postgres/Redis queue. |
| **AI Cost Overruns & Margin Erosion** | Unbounded chat or image generation could exceed RM49/RM99/RM299 plan margins. | Enforce server-side atomic credit reservations, max context/output token caps, deterministic image resizing (never regenerate per platform), and daily/monthly provider budget ceilings. |
| **Duplicate Publishing on Worker Crash** | Reputational damage to customer brands. | Unique idempotency key per `(destination_id, revision_id, slot)`, worker job leases, and provider reconciliation before any retry (`UNKNOWN_OUTCOME` for ambiguous timeouts). |
| **Cross-Tenant Data / AI Memory Leakage** | Critical SaaS security failure. | Mandatory `workspace_id` on every tenant table, strict Supabase RLS policies, tenant-scoped caches, and automated cross-tenant penetration tests in Phase 1 & 6. |
| **Financial Content Compliance (SC Malaysia / Platform Policies)** | Account bans or legal exposure for MTC financial content. | Hard-locked server-side guardrails (anti-fraud, no guaranteed returns, no unlicensed investment advice), mandatory AI Reviewer check (cannot be disabled), and mandatory human Owner approval before any publish. |

---

## 5. Required External Services, Credentials & API Approvals

| Service / Provider | Purpose | Required Credentials (Placeholders Only) | Approval / Readiness Gate |
|---|---|---|---|
| **Supabase** | PostgreSQL DB, Auth, RLS, Private Storage | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` | Needed in **Phase 1** (Staging + Prod projects) |
| **Vercel** | Next.js PWA Hosting (Customer + Super Admin) | Vercel Project & Commercial Plan | Needed in **Phase 1** (check commercial terms) |
| **Durable Worker Host** | Always-on Queue & Publishing Workers (Railway / Fly.io / Upstash QStash) | `WORKER_SERVICE_TOKEN`, `REDIS_URL` (if BullMQ) | Needed in **Phase 3** (architecture decided in Phase 1) |
| **Google Gemini API** | Primary AI text (`gemini-2.5-flash/pro`) & image (`imagen-3.0`) | `GEMINI_API_KEY` | Needed in **Phase 2** (verify image model billing/entitlement) |
| **Meta Developer App** | Threads API, Facebook Page API, Instagram Professional API | `META_APP_ID`, `META_APP_SECRET` | Needed in **Phase 3** (OAuth + App Review required) |
| **TikTok Developer App** | TikTok Business Content Posting API | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | Needed in **Phase 3+** (Strict audit & eligibility review) |
| **Telegram BotFather** | Official Shared PA Bot Pool + Customer Channel Bots | `TELEGRAM_PA_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` | Needed in **Phase 3/4** (separate PA vs Channel bots) |
| **Payment Gateway** | Malaysia SaaS Billing (Stripe / Billplz / ToyyibPay / CHIP) | `PAYMENT_API_KEY`, `PAYMENT_WEBHOOK_SECRET` | Needed in **Phase 5** (**Owner decision required**) |
| **App Encryption & Monitoring** | Token encryption at rest, error tracking (Sentry) | `ENCRYPTION_KEY`, `SENTRY_DSN` | Needed in **Phase 1 / Phase 6** |
