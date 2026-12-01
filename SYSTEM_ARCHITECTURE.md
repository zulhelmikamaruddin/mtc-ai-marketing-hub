# MTC AI Marketing Hub — System Architecture Plan

**Version:** 1.2 (Master PRD V4.0 + Final Phase 2 Owner Decisions)  
**Target Stack:** Next.js (App Router) · TypeScript · Tailwind CSS · Vercel (Frontend/API) · **Supabase Free** (PostgreSQL, Auth, RLS, Storage, Cron, Edge Functions) · Railway (Optional Fallback Only — RM0 dev target)

---

## 1. High-Level Architecture Overview

```mermaid
flowchart TD
    subgraph Clients["Mobile-First PWA Clients"]
        CustPWA["Customer PWA (Next.js)"]
        AdminPWA["Super Admin PWA (Next.js + MFA)"]
        TgUser["Customer Private Telegram Chat"]
    end

    subgraph Edge["Vercel (Next.js App Router + API Gateway)"]
        AuthMW["Auth & RBAC Middleware"]
        RestAPI["Authenticated REST / Route Handlers"]
        Webhooks["Signed Webhook Ingress (Telegram / Billing / OAuth)"]
    end

    subgraph Data["Supabase Cloud"]
        SupaAuth["Supabase Auth + MFA"]
        PG["PostgreSQL + Row Level Security (RLS)"]
        Storage["Supabase Private Storage (Master Images & Resizes)"]
    end

    subgraph Workers["Dedicated Always-On Worker Service (Railway / Fly.io)"]
        Sched["Scheduler & Cron Lease Poller (1-min)"]
        AIWorker["AI Generation & Deterministic Resize Worker"]
        PubWorker["Idempotent Social Publishing Worker"]
        PAWorker["Telegram PA Outbound & Report Worker"]
        SyncWorker["Analytics Snapshot & Token Refresh Worker"]
    end

    subgraph External["Official External APIs"]
        Gemini["Google Gemini API (Text + Imagen)"]
        Social["Threads / FB Page / IG Pro / TikTok / TG Channel"]
        TgBotPool["Telegram PA Bot Pool API"]
        Payment["Payment Gateway (TBD)"]
    end

    CustPWA --> AuthMW
    AdminPWA --> AuthMW
    TgUser <--> TgBotPool
    TgBotPool --> Webhooks
    Payment --> Webhooks

    AuthMW --> RestAPI
    RestAPI --> SupaAuth
    RestAPI --> PG
    RestAPI --> Storage
    Webhooks --> PG

    Sched --> PG
    AIWorker --> PG
    AIWorker --> Storage
    AIWorker --> Gemini
    PubWorker --> PG
    PubWorker --> Storage
    PubWorker --> Social
    PAWorker --> PG
    PAWorker --> TgBotPool
    SyncWorker --> PG
    SyncWorker --> Social
```

---

## 2. Frontend & PWA Architecture

### 2.1 Single Repository, Two Distinct App Shells
To maximize code reuse for shared design tokens, TypeScript types, and UI primitives while strictly isolating Customer and Super Admin security boundaries:
- **Route Groups in Next.js App Router:**
  - `src/app/(customer)/...` — Customer Mobile-First PWA (`Home`, `Content`, `Publish`, `Analytics`, `More`).
  - `src/app/(admin)/admin/...` — Super Admin Mobile-First PWA (`Dashboard`, `Pelanggan`, `Workspace`, `Laporan`, `Lainnya`). *(Optionally mapped to `admin.domain.com` via Next.js middleware in production).*
  - `src/app/(auth)/...` — Customer Auth (`/login`, `/register`, `/verify`) and separate Admin Auth (`/admin/login`, `/admin/mfa`).
- **PWA Capabilities:**
  - Separate or dynamic `manifest.webmanifest` supporting "Add to Home Screen", dark navy `#080B12` theme color, `viewport-fit=cover`, and CSS `env(safe-area-inset-bottom)` padding on bottom navigation bars.
  - Desktop presentation preserves the approved mobile-first `max-width: 430px` / responsive centered app shell experience without redesigning into a desktop-first dashboard.

### 2.2 Shared Design System (Preserving Approved Prototypes)
- Extracted directly from the approved Gemini prototypes into `tailwind.config.ts` and `src/styles/tokens.css`:
  - Colors: `bg-outer (#04060A)`, `bg-app (#080B12)`, `bg-nav (#0B1020)`, `bg-card (rgba(20, 27, 45, 0.88))`, `bg-card-solid (#141B2D)`, `bg-input (#090D16)`, `mint (#00EFA5)`, `mint-soft (#36E6B2)`, `violet (#8B5CF6)`, `cyan (#22D3EE)`, `amber (#F59E0B)`, `danger (#FF426C)`.
  - Reusable UI primitives: `AppShell`, `BottomNav`, `GlassCard`, `HeroCard`, `KpiPillStrip`, `FilterChipRow`, `StatusBadge`, `ProgressBar`, `ActionTile`, `BottomSheetModal`, `ToastBanner`, `EmptyState`, `ErrorState`, `LoadingSkeleton`.

---

## 3. Security & Multi-Tenant Isolation Model

1. **Workspace Owner Model (No Customer Team/Access):**
   - Each customer user owns one workspace (Starter/Business) or multiple brand workspaces under one subscription (Agency).
   - No customer sub-users, invitations, or delegated roles.
2. **Defense-in-Depth Isolation:**
   - **Layer 1 (Database):** Every tenant-owned table has `workspace_id UUID NOT NULL` with strict Supabase RLS policies validating `auth.uid()` against `workspaces.owner_id`.
   - **Layer 2 (API Server):** Every API route extracts the verified session user, checks workspace ownership, and validates subscription entitlements server-side before querying or mutating.
   - **Layer 3 (Super Admin Separation):** Super Admin identities live in a dedicated `admin_users` table with mandatory MFA (`aal2` enforced via Supabase Auth). Service-role bypass is strictly confined to audited server-side admin API routes and internal workers—never exposed to browser code.
3. **Secrets & Credential Security:**
   - OAuth access/refresh tokens and Telegram bot tokens are encrypted at rest using envelope encryption (`AES-256-GCM` via `ENCRYPTION_KEY` or Supabase Vault).
   - Secrets are never returned in API responses (only masked metadata, scopes, and expiry timestamps).
   - Redacted structured logging ensures tokens and PII never leak into logs or AI prompts.

---

## 4. Core Subsystem Designs

### 4.1 AI Staff & Master Content Pipeline (Phase 2)
- **Single Server-Side Adapter:** `src/lib/ai/gemini-adapter.ts` wrapping Google Gemini text (`gemini-2.5-flash` / `gemini-2.5-pro`) and image (`imagen-3.0-generate`) models. Optional OpenAI fallback interface disabled by default.
- **Master Content + Deterministic Resize:**
  1. Generate 1 Master Content concept + 1 Master Image (1 content credit + 1 image credit).
  2. Generate platform-specific captions in a single batched structured JSON call (validated via Zod).
  3. Generate aspect-ratio derivatives (`1:1`, `4:5`, `9:16`, `16:9`) deterministically using `sharp` in the worker and store in Supabase Private Storage (**0 extra AI image credits**).
- **Hard Guardrails:** Server-side policy validator runs before generation and before dispatch. System guardrails (anti-fraud, no guaranteed returns, no unlicensed investment advice, mandatory human approval) cannot be overridden by user instructions or disabled by UI toggles.

### 4.2 Event-Driven Free-Tier Scheduling & Publishing Engine (Phase 3)
- **RM0 Primary Strategy:** Supabase `pg_cron` → Supabase Edge Function (`supabase/functions/dispatch-due-posts`) → authenticated `POST /api/cron/publish` (`x-worker-token`). **Railway** is retained strictly as an optional fallback if future volume exceeds Supabase Free Tier limits.
- **PostgreSQL-Backed Durable Outbox / Queue (`outbox_jobs` & `publish_jobs`):**
  - Priority tiers: `P1` (Emergency/Security), `P2` (PA Chat/Approval), `P3` (Due Publishing/Content), `P4` (Reports/Analytics).
  - Atomic claiming using `SELECT ... FOR UPDATE SKIP LOCKED` with a `lease_until` timestamp (recovers automatically if a worker crashes).
  - **Pre-Dispatch Verification:** Immediately before calling any social API, worker re-verifies:
    1. Global emergency pause is OFF
    2. Workspace is `active` (not suspended)
    3. Revision hash matches the approved revision in `approvals`
    4. Destination token is valid & consented
    5. Idempotency key `(destination_id, revision_id, slot_utc)` has not already succeeded
  - **Failure & Ambiguity Handling:** Max 3 retries with exponential backoff + jitter respecting `Retry-After`. If timeout occurs after submission, run `reconcile()`; if still unknown, mark `UNKNOWN_OUTCOME` for human review (never blind retry).

### 4.3 Telegram AI Marketing PA & Multi-Bot Pool (Phase 4 — Event-Driven RM0)
- **Strict Separation:** PA Bot Pool (`telegram_pa_bots`) handles private 1:1 customer chat and notifications via event-driven webhooks (`/api/webhooks/telegram/[botId]`) + PostgreSQL `telegram_outbound_queue` (zero continuous worker required). Customer Telegram Channels (`social_accounts` where `provider = 'telegram_channel'`) use completely separate credentials.
- **Atomic Bot Allocation:** When a customer clicks "Connect Telegram", the server atomically selects a healthy bot (`status = 'active'` and `assigned_count < capacity`, default 100 internal target), generates a 10-minute hashed single-use deep-link token, and binds `(user_id, bot_id, telegram_user_id, chat_id)` upon `/start`.
- **Webhook Ingress:** `POST /api/webhooks/telegram/[botId]` validates per-bot `X-Telegram-Bot-Api-Secret-Token`, deduplicates `(bot_id, update_id)` in `telegram_updates`, rejects group chats, and enqueues work into `outbox_jobs`.

### 4.4 Atomic Credit & Quota Ledger (Phase 2 & 5)
- All quotas (`social_destinations`, `master_content`, `master_image`, `ai_chat_credits`) are enforced server-side against the active `subscription` and its pinned `plan_version`.
- **Reserve → Settle / Release Pattern:**
  1. Before an AI call, insert a `RESERVATION` row in `credit_ledger` inside a DB transaction verifying `current_balance >= cost`.
  2. On success, insert a `SETTLEMENT` row (or finalize reservation) with exact request ID.
  3. On failure/timeout, insert a `REFUND` row automatically.
  4. Admin manual adjustments (`ADD` / `DEDUCT`) require a mandatory `reason`, prevent negative balances, and write to `admin_audit_logs` in the same transaction.

---

## 5. Proposed Repository Folder Structure (Phase 1 Target)

```text
mtc-ai-marketing-hub/
├── docs/ / root *.md           # Planning & status docs (Audit, Roadmap, Architecture, DB, Checklist, Status)
├── references/                 # Read-only PRD V4.0 & prototype screenshots
├── supabase/
│   ├── migrations/             # Versioned SQL migrations (tables, indexes, RLS, functions)
│   └── seed.sql                # Staging-only demo seed data
├── src/
│   ├── app/
│   │   ├── (auth)/             # Customer & Super Admin login / MFA routes
│   │   ├── (customer)/         # Customer PWA shell & 5-tab routes
│   │   ├── (admin)/admin/      # Super Admin PWA shell & 13 module routes
│   │   └── api/                # Versioned REST & Webhook route handlers
│   ├── components/
│   │   ├── ui/                 # Shared MTC glassmorphism primitives
│   │   ├── customer/           # Customer-specific widgets
│   │   └── admin/              # Super Admin-specific widgets & modals
│   ├── lib/
│   │   ├── supabase/           # Browser, Server, and Admin-only clients
│   │   ├── auth/               # Session, RBAC, MFA guards
│   │   ├── entitlements/       # Plan limits & quota checks
│   │   ├── ai/                 # Gemini adapter, prompts, guardrails (Phase 2)
│   │   ├── connectors/         # Social API adapters (Phase 3)
│   │   ├── telegram/           # PA bot pool & webhook handlers (Phase 4)
│   │   └── billing/            # Payment provider adapter (Phase 5)
│   └── types/                  # Shared TypeScript interfaces & Zod schemas
├── worker/                     # Dedicated always-on Node/TS worker entrypoint (Phase 3+)
├── .env.example                # Placeholder environment variables only
└── package.json
```


---

## 6. Phase 5 — Subscription, Manual Billing, Analytics & 13-Module Super Admin

- **Zero-Cost Manual Payment Activation (`manual_only`):** Customers submit unique payment references (plus optional private receipt in `payment-receipts` bucket). Subscriptions are NEVER auto-activated on upload (`status = 'pending'`). Super Admin verifies and approves via `/api/admin/billing`, triggering atomic idempotent `grant_monthly_credits_atomic()` + `subscription_history` + `billing_events` + `admin_audit_logs`.
- **Modular Gateway Adapter:** Ready for Stripe, Billplz, ToyyibPay, or CHIP, strictly blocked unless `ALLOW_LIVE_PAYMENT_GATEWAY=true` is explicitly authorized by the Owner.
- **Analytics Separation:** Recurring revenue (`MRR` / `ARR = 12 × MRR`) is strictly separated from actual collected cash (`manual_payment_submissions` approved/refunded). AI usage separates `actual_cost_myr`, `estimated_cost_myr`, and `mock_zero`. Customer marketing analytics preserves `N/A` whenever platform API data is unavailable.
- **Super Admin 13-Module APIs:** Backed by `/api/admin/overview`, `/api/admin/customers`, `/api/admin/billing`, `/api/admin/operations`, `/api/admin/publishing`, `/api/admin/telegram`, and `/api/admin/support` — all enforced with `requireSuperAdmin()` (email/password + `admin_users` allowlist; MFA optional) and mandatory `admin_audit_logs`.


---

## 7. Phase 6 — Security Hardening, Reliability & Free-Tier Scaling
- **PostgreSQL RPC Hardening (`0007`):** Every `SECURITY DEFINER` function pins `SET search_path = public, pg_temp`; internal worker RPCs (`claim_due_publish_jobs`, `allocate_telegram_pa_bot`, `recover_expired_publish_leases`) are restricted to `service_role`; credit RPCs validate `p_owner_id = auth.uid()` or `is_verified_super_admin()`.
- **HTTP & AI Security:** Strict security headers (`next.config.ts`), prompt-injection detection, bounded token/request limits, same-origin CSRF checks, and Paid AI Kill Switch (`src/lib/security/hardening.ts`).
- **Crash & Lease Recovery:** `recover_expired_publish_leases()` recovers stuck `leased` jobs with exponential backoff or routes maxed-out jobs to `unknown_outcome` for reconciliation (never blind retries).
- **System Health Telemetry:** `/api/admin/health` reports real DB latency, queue depth, expired leases, and `N/A` for unavailable free-tier metrics.
