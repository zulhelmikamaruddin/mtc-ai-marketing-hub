# MTC AI Marketing Hub — Phased Development Roadmap

**Baseline:** Master PRD V4.0 (1 December 2026)  
**Rule:** Execute strictly one phase at a time. Each phase requires demonstration, automated tests, documented limitations, and explicit Owner sign-off before advancing.

---

## Phase 1 — Foundation, Mobile PWA, Authentication & Database
**Goal:** Establish the production-grade multi-tenant foundation and migrate both approved Mobile-First PWA prototypes into Next.js without live publishing or live AI calls.
- **Deliverables:**
  - Next.js (App Router) + TypeScript + Tailwind CSS repository with shared MTC dark-navy/mint/violet glassmorphism design tokens.
  - Both Mobile-First PWA shells (`Customer App` at `/` and `Super Admin App` at `/admin` or dedicated subdomain) with PWA manifest, mobile safe areas, and responsive desktop framing.
  - Preservation of exact navigation:
    - Customer: `Home`, `Content`, `Publish`, `Analytics`, `More` (9 items, no Team & Access).
    - Super Admin: `Dashboard`, `Pelanggan`, `Workspace`, `Laporan`, `Lainnya` (all 13 modules routed).
  - Supabase Auth (Customer Workspace Owner) + separate privileged Super Admin Auth with mandatory MFA.
  - Core PostgreSQL schema, `workspace_id` tenant isolation, Row Level Security (RLS), and server-side plan entitlements.
  - Clean separation of Staging/Demo data (explicitly labelled `DEMO`) and removal of prototype reset/fake-health artifacts for production builds.
- **Exit Gate:** Route coverage verification, mobile viewport & safe-area tests, cross-tenant RLS isolation tests, zero secrets in client bundle, Owner UI/UX sign-off.

---

## Phase 2 — Brand Intelligence & AI Staff Engine
**Goal:** Enable real per-brand intelligence profiles and server-side Gemini AI content generation with strict quota and guardrail enforcement.
- **Deliverables:**
  - Locked 5-section Brand Intelligence Profile (14 required units: `3+1+2+3+5`), versioned saves, completeness validation (new users start blank), and deterministic zero-credit Live Role Preview.
  - Server-side Gemini API adapter with structured JSON schema validation, retry bounds, and cost/token logging.
  - 6 AI Staff roles (`Manager`, `Copywriter`, `Designer`, `Reviewer`, `Analyst`, `Strategist`) with confirmed plan-aware access: **Starter RM49** includes `AI Manager` + `AI Copywriter` (while Master Image generation, deterministic resizing, and mandatory system-level safety/compliance checks remain available within Starter quota); **Business RM99** & **Agency RM299** include all 6 AI Staff.
  - Master Content & Master Image workflow: default 2 topics + 2 master images/day, batch platform captions, deterministic server-side image resizing (`1:1`, `4:5`, `9:16`, `16:9` at **0 extra image credits**), safe-zone crop preview.
  - Immutable content revisions, Approval Centre (any edit invalidates approval), and atomic `credit_ledger` reservation/settlement/refund.
  - Agency multi-brand support with shared subscription-level quota visibility (per-brand usage + aggregate remaining).
- **Exit Gate:** Schema validation tests, concurrent quota/credit reservation tests, deterministic resize verification (2 masters = 2 AI image calls, never 10), approval invalidation tests, zero cross-brand memory leakage.

---

## Phase 3 — Social Media APIs, Approval & Publishing Automation
**Goal:** Connect official social media APIs and deploy a durable, idempotent background publishing engine with strict human approval gates.
- **Deliverables:**
  - Official OAuth 2.0 & Bot API connectors (encrypted tokens at rest, PKCE/state validation, scope & expiry tracking):
    1. Threads API (Proof of Concept first)
    2. Facebook Page API
    3. Instagram Professional API
    4. Telegram Channel Bot API (strictly separated from PA Bot)
    5. TikTok Business API (enabled only after app eligibility/review)
  - Manual publishing task workflow for Facebook Personal & Facebook Groups (copy caption, download resized asset, mark manually posted — never marked API-confirmed).
  - Durable database/worker queue hosted on **Railway** (planned worker host; do NOT provision or activate paid services until Phase 3 cost/capacity validation) with UTC storage + MYT display, worker leases, unique idempotency keys `(destination_id, revision_id, slot)`, Retry-After exponential backoff (max 3 retries), 30-min late grace (`MISSED`), and `UNKNOWN_OUTCOME` reconciliation.
  - Granular controls: Workspace automation pause (stops new generation), Workspace suspension (stops generation & publishing), Global emergency pause (blocks new dispatch; never blindly replays backlog on resume).
- **Exit Gate:** Owner-approved real test post on Threads (verified by external provider ID), duplicate-worker crash test, revoked token blocking test, emergency pause test.

---

## Phase 4 — Telegram AI Marketing PA & Multi-Bot Pool
**Goal:** Deliver the private Telegram AI Marketing PA interface backed by a scalable, admin-managed multi-bot pool.
- **Deliverables:**
  - Shared official PA Bot onboarding via 10-minute single-use hashed deep-link tokens; atomic chat binding; explicit active-brand selection for Agency multi-brand users; disconnect & re-link flows.
  - Admin Bot Pool engine: configurable internal target allocation (default 100 unique customers/bot), atomic assignment to healthy bots, full-pool alerts & dashboard fallback, pause/drain/relink controls, per-bot webhook secret & `(bot_id, update_id)` deduplication.
  - Daily operational schedule (editable MYT): `07:00` Morning Briefing (concise summary + preview/approve/edit/reject inline keyboards), post-publish results (`09:00` / `20:00`), `23:00` Daily Report, Sunday `21:00` Weekly Report, 1st-of-month Monthly Report, and event-driven alerts.
  - Zero-credit deterministic commands (`/menu`, `/today`, `/usage`, `/report`, `/status`, `/pause`, `/resume`) + bounded 1-credit AI natural language chat (shared balance with web app; zero-credit fallback keeps commands & reports running).
- **Exit Gate:** Private recipient isolation test, concurrent capacity race test, expired/replayed link token rejection, duplicate webhook dedupe, zero-credit command availability, 429 throttle & recovery test.

---

## Phase 5 — Subscription, Billing, Analytics & Super Admin Operations
**Goal:** Complete real analytics, live payment gateway integration, and full production backend wiring for all 13 Super Admin modules.
- **Deliverables:**
  - Real Analytics Engine: 24h/7d snapshots & daily sync; strict `N/A` for unavailable metrics (never zero-filled); labelled engagement denominators; stored reports before Telegram delivery; CSV/PDF export.
  - Payment Provider Adapter: hosted checkout, signed webhook with event deduplication, subscription lifecycle (`trial`, `active`, `past_due`, `cancelled`, `expired`), grace/downgrade handling (never silent deletion), invoices & receipts.
  - Full Backend Integration of all 13 Super Admin Modules: single source of truth metrics, versioned Plan editor, transactional credit/subscription mutations with mandatory reason & before/after audit trail, AI cost & budget monitoring, AI prompt versioning/rollback, Social API health, Queue/System Health, Telegram Bot Pool console, Support/Announcements, and Security/Maintenance controls.
- **Exit Gate:** Duplicate payment webhook test, quota reconciliation, negative-credit prevention test, admin RBAC/audit verification, report export accuracy check.

---

## Phase 6 — Security, Reliability & Scaling
**Goal:** Harden the platform for multi-tenant production traffic and validate disaster recovery.
- **Deliverables:**
  - Priority queues (`P1` emergency/security, `P2` chat/approval, `P3` due publishing/content, `P4` reports/analytics) with per-tenant fair scheduling and outbound Telegram throttling (proposed 20 msg/s with headroom).
  - Load testing: 100 destinations × 2/day + 100-job burst, scaling up to 100 / 1,000 / 5,000 / 10,000 customer simulations.
  - Security hardening: CSP, CSRF, XSS sanitization, upload validation, secret rotation procedures, cross-tenant penetration tests.
  - Automated DB backups & tested restore drill (RPO 24h / RTO 4h), alerting, dead-letter queue recovery, and operational incident runbooks.
- **Exit Gate:** Penetration test pass, worker crash & lease recovery proof, 429/outage chaos test, verified backup restore, measured unit economics & throughput report.

---

## Phase 7 — Beta Testing & Production Deployment
**Goal:** Controlled rollout from internal testing to public SaaS launch.
- **Deliverables:**
  - Stage 1: Internal Owner & consenting account owners live test.
  - Stage 2: 5–10 consenting beta customers (free/invited beta).
  - Stage 3: Paid beta with verified payment gateway, unit economics, legal/privacy terms, and support workflows.
  - Stage 4: Production launch & measured scaling.
- **Exit Gate:** Verified Meta/TikTok/Telegram approvals, confirmed payment provider & cost margins, privacy/terms published, Owner final production sign-off.
