# MTC AI Marketing Hub — V4.0 implementation amendments
1 December 2026 | Controlling requirements for Antigravity

This revision supersedes conflicting V3/V2/V1 requirements. Both Customer and Super Admin mobile-first PWA prototypes are reported complete by the owner. Screenshots are simulated, not proof of functional integrations. Obtain both actual Gemini source exports before coding; preserve their visual language and navigation. No desktop-first admin, no customer Team & Access. Historical appendix is reference only.

## Phase 1 — Foundation and both PWA shells
Import both prototypes, inspect dependencies, route maps and state; implement shared design tokens, mobile safe areas, accessible controls, loading/error/empty states, separate privileged admin authentication with MFA, tenant RLS and server-side entitlements. Remove demo reset, fake health and demo identity in production. Keep customer navigation Home, Content, Publish, Analytics, More; admin navigation Dashboard, Pelanggan, Workspace, Laporan, Lainnya. Staging first; no live API writes. Gate: route coverage, mobile tests, isolation and owner acceptance.

## Phase 2 — Brand intelligence and AI content
Retain V3 five sections and 14 required units (3+1+2+3+5), live role preview, locked guardrails and single owner approval. Six AI staff; PA is an interface, not a seventh staff entitlement. Two topics and two master images per day by default; one image per topic, deterministic resize and platform-specific captions. Never charge extra image credits for resizing. Starter/Business single brand; Agency multi-brand with shared subscription-level quota across all workspaces (proposed implementation rule, confirm before billing). Show per-brand usage and aggregate remaining quota. Gate: schema validation, credit ledger, approval revision and safe-zone tests.

## Phase 3 — Publishing and automation
Retain V3 official connectors, queue, retries and owner approval. Distinguish draft generation, scheduled publishing and report jobs. Workspace automation pause stops new generation; suspension stops generation and publishing; global emergency pause blocks new dispatch. In-flight jobs visible; resume does not bypass approval or blindly replay backlog. Gate: real owner-approved test per eligible connector and no duplicate dispatch.

## Phase 4 — Telegram AI Marketing PA and bot pool
Start with one shared private PA bot. Admin can register more bots and configure target allocation, default 100 unique customers per bot (internal operational target, NOT Telegram limit or guaranteed throughput). Assign a customer to one bot, preserve sticky assignment across brands, explicit active brand selection. 100/200 customers with one/two bots is an allocation example only. New links choose healthy bot with capacity atomically; full pool alerts admin and queues onboarding or offers dashboard fallback. Existing customers are not disconnected when capacity is lowered. Reassignment requires authenticated relink and user Start on new bot; never assume chats transfer. Store bot ID, encrypted secret reference, status, capacity, assigned count, last heartbeat; per-bot webhook secret and dedupe (bot_id, update_id), outbound throttling, retries and delivery metrics. Separate PA from publishing channel credentials. Admin can add, pause, drain, assign and monitor bots; audit every change, never display tokens. Paused bot stops new allocation; queued delivery behavior must be explicit. Keep report schedule and free commands from V3. Gate: correct private recipient, capacity race test, relink, revoked token, 429 and failure recovery.

## Phase 5 — Billing, analytics and Super Admin operations
Implement all 13 modules below. Use one source of truth for subscriptions, workspace status, ledger and metrics. Prices RM49/99/299 and quotas as V3; plan edits versioned, existing subscriptions unaffected until explicit migration/renewal policy. All financial and quota mutations server-side, transactional, reason mandatory, confirmation, audit before/after, actor, time and request ID. Credit deduction cannot make balance negative; manual extension does not silently charge or reset credits. Plan change preview shows effective date, entitlement impact and billing implications; no silent deletion. Gate: payment webhook dedupe, quota reconciliation, audit, export and admin permission tests.

## Phase 6 — Reliability, security and scaling
Retain V3 load tests, backup/restore, rate limits, monitoring and incident runbooks. Add bot pool tests and admin emergency controls. Scale workers by measured queue and provider constraints, not by bot count alone. Never evade platform limits. Gate: restore, isolation, failure injection, queue recovery, measured cost and throughput.

## Phase 7 — Internal test, beta and production
Owner and consenting account owners first; 5–10 beta customers, paid beta then launch. Verify actual platform approvals, payment provider, costs, privacy, support and legal requirements. Each phase requires demo, tests, known limitations and owner sign-off. No live credentials or publication without authorization.

## Super Admin — 13 module acceptance scope
1. Dashboard: MRR, customer count, workspace count, automation issues, scheduler/worker state, quick links and alerts. Toggle must reflect actual persisted state; separate desired state from worker health. No hard-coded SYS OK 100%.
2. Customer Management: directory/search/plan/status filters; customer details, dates, plan, social/content/image/chat quotas; change plan, extend, add/deduct credits, suspend/reactivate; mandatory reason and activity log.
3. Workspace Management: directory, owner/customer ID, plan, profile completion, six role statuses, schedules, resource usage, pending approval and publishing failures; pause/resume, suspend/reactivate, retry eligible task, audit. Profile read-only by default; no silent admin edits. Distinguish workspace lifecycle from automation state; paused automation may overlap active workspace.
4. Reports & Analytics: daily/weekly/monthly filters, revenue, MRR, ARR, churn, costs, margin, growth, publishing success, platform metrics and export. Define each denominator and period; ARR = 12 x MRR; margin based on actual relevant costs, not AI cost alone if labelled gross margin. Do not combine incompatible metrics; N/A if unavailable.
5. Subscription & Plans: plan catalog, quotas, role and feature entitlements, versioned editor and effective date.
6. Revenue & Billing: payments, invoices, renewals, failures, transaction search and reconciliation; no simulated success in production.
7. AI Usage & Cost: model/provider, tokens, image calls, costs by plan/customer, budget alerts and limits, actual vs estimated.
8. AI Staff Management: six role prompts, model configuration, version history, safe rollout/rollback, role enablement; locked safety and approval cannot be disabled.
9. Social API Management: five official platform adapters, scopes, expiry, errors, rate limits, connection counts; no exposed tokens.
10. Automation & System Health: scheduler, workers, queues, pending/processing/success/failure, retries, incident alerts and emergency pause; idempotency and reconciliation.
11. Telegram AI Marketing PA: bot pool, allocation, status, delivery queue, report delivery and failures; controls as Phase 4.
12. Support & Announcements: ticket directory, priority, status, replies, targeted announcements with preview/confirmation; scoped audited support access.
13. Security & System Settings: admin MFA, audit, maintenance, masked credentials, retention, backup status and emergency controls. No demo reset in production.

## Corrections and acceptance checks
Dashboard example shows active scheduler with OFF toggle: bind both to persisted state, show health separately. Workspace example shows 7 total and 6 active, while dashboard says 7 active: use same query and distinguish total from active. Customer total/status cards must reconcile with filters; automation paused is a separate dimension. Agency 50 destinations and 500 content/images are plan totals, not duplicated per brand. Reports platform percentages require named metrics and denominators. Remove misleading COMPLETE/PHASE 2B and fake system health in production. Lainnya must retain all nine navigable modules; verify actual exported code, not just header. Final nine module screenshots were not supplied; owner reports completion, so verify during source import. Retry publishing only after reconciliation if outcome unknown. Do not use example customer identities, URLs or metrics as real production data.

## Handoff and unresolved decisions
Both Gemini source exports (Customer PWA V2.2 and Super Admin PWA) have been supplied and audited.

### Confirmed Owner Decisions (1 December 2026 — Final Override)
1. **Super Admin Authentication:** Super Admin MFA (Google Authenticator / TOTP) is **NOT mandatory**. Super Admin authentication uses email and password backed by secure password recovery, login rate limiting, session management, `admin_users` allowlist, server-side authorization on all protected routes/APIs, and immutable audit logs.
2. **RM0 Development Infrastructure Strategy:** Prioritize **Supabase Free, Cron, Edge Functions, and event-driven processing** alongside Vercel Frontend. **Railway is optional fallback infrastructure only**. Target RM0 infrastructure cost during development; do not activate paid services without explicit owner approval.
3. **Starter RM49 AI Staff & Capabilities:** Includes `AI Manager` + `AI Copywriter`. Master Image generation, automated deterministic resizing (`1:1`, `4:5`, `9:16`, `16:9` at 0 extra image credits), and mandatory system-level safety/compliance checks remain available within the Starter plan quota.
4. **Business RM99 & Agency RM299 AI Staff:** Include all 6 AI Staff (`AI Manager`, `AI Copywriter`, `AI Designer`, `AI Reviewer`, `AI Analyst`, `AI Strategist`). Agency supports multi-brand with shared subscription-level quotas across brands.
5. **Daily Content Cap & Approval:** Maximum **2 Master Content cycles per brand per day** (morning and evening slots). All publishing requires explicit owner approval; any edit invalidates prior approval.
6. **Phase 4 Telegram PA Execution Mode:** Event-driven per-bot webhooks (`/api/webhooks/telegram/[botId]`) + PostgreSQL idempotent `telegram_outbound_queue` on Supabase Free tier (RM0). Live outbound Telegram delivery activates only when `LIVE_TELEGRAM_PA_ENABLED=true` and official BotFather tokens are registered by Super Admin.

Remaining open decisions for later phases: payment provider, final cost economics, top-ups, regeneration charging, grace/retention, Agency brand count, model availability and platform approvals. Confirm shared quota and bot allocation policies before live operation. No production readiness claim.

---
# Detailed baseline (V3 retained and updated; V4 amendments control)
# MTC AI MARKETING HUB
## SaaS Product Requirements Document V4.0
**1 December 2026 · Development baseline · Owner / Antigravity**

**Vision:** Your marketing team in your pocket. Dashboard = marketing office; AI Staff = team; Telegram AI Marketing PA = daily communication. Cloud operation without owner PC. V4 supersedes V3, V2 and V1 wherever inconsistent. Customer prototype V2.1 and the latest Brand Intelligence Profile screenshots are the visual baseline. All screenshots are design references or simulated data, never evidence of working integrations.

## Phase 1 — SaaS foundation & UI prototype
**Deliver:** responsive Next.js/TypeScript/Tailwind app, Supabase Auth/Postgres/Storage, tenant isolation, staging deployment, both mobile-first portals from owner-supplied prototypes; landing page staged. Vercel frontend plus durable worker hosting (commercial plan and limits to be checked). No live publishing in prototype.

| Plan | Starter | Business | Agency |
|---|---:|---:|---:|
| Monthly price | RM49 | RM99 | RM299 |
| Connected social destinations | 3 | 10 | 50 |
| Master Content / cycle | 60 | 120 | 500 |
| Master Images / cycle | 60 | 120 | 500 |
| AI staff | 2 | 6 | 6 |
| AI Chat Credits / cycle | 300 | 900 | 3,000 |
| Telegram PA & all routine reports | Yes | Yes | Yes |
| Advanced analysis | No | Yes | Yes |
| Multi-brand | No | No | Yes |

Prices and content direction agreed; chat quotas are proposed launch defaults accepted in principle, subject to measured cost. Starter role mapping proposed: Manager + Copywriter, with basic visual generation and deterministic validation available; all plans retain human approval and safety checks. Single brand for Starter/Business proposed. One destination = one connected page/profile/channel, not one platform. Subscription limits enforced server-side, not UI only. No unlimited AI.

**Onboarding:** register → verify email → select plan → create brand → connect social destinations → connect Telegram → configure schedule → preview/approve first content. One Workspace Owner approves and manages the customer workspace. Remove Team & Access, invitations and delegated editor/approver/analyst roles from customer MVP. External account owners authorize their own destinations through official consent; record ownership and revocation without requiring team membership. Super-admin remains a separate privileged identity for later operations. Tenant ID on all records, RLS plus server authorization; no cross-tenant queries.


Design tokens: #0B1020 navy, #141B2D surfaces, #36E6B2 mint, #8B5CF6 violet; premium glass cards, restrained glow, mobile responsive, accessible contrast. Routes: Overview, AI Staff, Social Accounts, Content Studio, Approval, Calendar, Publishing, Analytics, Reports, Telegram PA, Usage/Billing, Settings. Admin: Customers, Plans, Revenue, Usage, System Health, Audit, Support. Mock metrics clearly labelled DEMO. Bottom navigation: Home, Content, Publish, Analytics, More. More: Profil & Bisnes, AI Staff Management, AI Automation Settings, Social Media Accounts, AI Marketing PA, Usage & Quota, Account & Plan, Notification Settings, Help & Tentang MTC. No Team & Access. Remove demo reset and Welcome/Auth shortcut from production; keep logout and support. Mobile PWA first, desktop responsive. Preserve existing prototype components, spacing, cards and interactions. Use consistent connected destination count across all screens; sample 8/10 is not a live count.

**Acceptance:** two tenants cannot read or mutate each other's data; responsive screens and empty/error/loading states; plan entitlements validated; no credentials in frontend. Deliver route map, migrations, seed data, screenshots and tests.


### Prototype references — Phase 1
Screens are simulated; earlier captures are subordinate to latest requirements.

![Home dashboard](prototype/1000223579.jpg)

![More menu — no Team & Access](prototype/1000223641.jpg)

![Help / prototype disclosure](prototype/1000223625.jpg)

## Phase 2 — AI staff, brand intelligence & master content
One server-side Gemini API adapter, role-specific prompts; optional OpenAI fallback off by default. Image generation requires eligible image model and separate cost accounting. Staff roles: Manager (plan), Copywriter (platform captions), Designer (visual brief/image), Reviewer (policy flags), Analyst (actual metrics), Strategist (experiments). PA is interface, not seventh autonomous staff. No AI permission to approve/publish or change billing.

Brand Intelligence Profile: products/services, target audience, language, tone, CTA, approved links, prohibited claims, visual identity, brand assets, past performance. Keep separate per brand. Default 7-day plan with 14 topics; editable. Morning and evening each use one topic + one master image + platform-specific captions. Batch caption generation by platform, not per account; reuse within same brand where appropriate, account-specific overrides optional. Resize master with deterministic code (9:16, 4:5, 1:1, landscape), preserve safe zones; preview crop and allow manual adjustment. Do not regenerate images per platform. TikTok requires supported media flow; static image does not automatically become eligible video.


### Locked Brand Intelligence Profile — customer UI
Five collapsible sections, progress 14 required units, save action and live role preview. Required units count 3 + 1 + 2 + 3 + 5. Optional fields never reduce completeness. A completed demo is not a completed new customer profile. New customers start blank, with clearly labelled examples only.
| Section | Required | Optional / behaviour |
|---|---|---|
| 1. Identiti Bisnes | Brand name, industry/niche, business description | Website, landing page |
| 2. Produk & Servis | At least one complete product/service | Multiple editable/deletable cards: name, description, price or quote, USP, promotion, product link. Proposed validation: name, description and USP required; price may be quote-based. |
| 3. Audiens & Matlamat Pemasaran | Target audience, primary objective | Pain points, interests, target location, editable content pillars |
| 4. Gaya Kandungan & Jenama | Language, tone, preferred CTA | Logo upload, two colours, visual style, example content, WhatsApp, Telegram and other CTA links |
| 5. Kawalan & Had Larangan | Prohibited claims, forbidden phrases, avoided topics, industry compliance, extra AI instructions | Each can explicitly be Tiada; system guardrails remain locked. |
Objectives: Brand Awareness, Engagement, Lead Generation, Sales Conversion, Community Growth, Customer Retention. Language: Malay, English, mixed, custom. Tone: professional, friendly, casual, educational, premium, inspirational, custom. Custom choices require text. Content pillars and visual style remain optional; AI can propose defaults without silently changing saved settings.
System guardrails: anti-fraud, no fabricated evidence or guaranteed returns, no unlicensed financial advice, mandatory owner approval. User instructions cannot override system restrictions. Validate on server before generation and dispatch; AI Reviewer toggle cannot disable mandatory checks. No compliance guarantee from a UI badge.
Save profile per brand with version, updated_at and completeness calculated from validated fields. Draft save allowed; proposed gate: automatic generation requires 14/14. Existing approved content is not silently rewritten; material policy changes require re-review before dispatch. AI roles read saved profile and relevant actual metrics; show live preview of role-specific context for six staff plus PA, not seven paid staff. Keep preview separate from real AI execution; deterministic template preview costs no chat credit. Do not insert MTC logo or sample links into customer output without approval.

Automation settings: generation toggle, editable morning/evening time picker, daily master/image count within entitlement, selected platforms and destinations, save and persistent state. Default two masters and two images; keep counts consistent and show quota impact. Generate before morning briefing, not at posting time. AI staff toggles respect plan and dependencies; disabled required role shows actionable explanation, never bypass approval.

Example: 30 days × 2 topics = 60 master contents, 60 images, 300 captions across five platforms. Actual publications depend on connected destinations and approval. Starter can use only three destinations; five-platform example applies to eligible higher plans. Each master consumes one content credit; image generation consumes one image credit. Proposed regeneration policy: new successful image uses image credit, caption revision uses chat credit if requested through PA, no double charge for the same operation; failed calls refund reserved credits. Confirm policy before paid launch.


Structured output: concept_id, brand_id, slot, pillar, hook, captions by platform, CTA, hashtags, media brief, risk flags, factual claims, sources, prompt version. Validate schema; reject malformed outputs after bounded retry. Record model, input/output tokens, image calls, cost and latency. AI suggestions never invent metrics or trading returns. Store immutable revisions; any edit invalidates approval. Approve exact revision, destination and schedule; bulk approval lists all items. Blocked items cannot publish.


**Acceptance:** two daily masters generate two images, not ten; five captions per master when five platforms selected; resizing does not call image AI; approval invalidation and concurrent quota reservations tested. No cross-brand memory leakage.


### Prototype references — Phase 2
Screens are simulated; earlier captures are subordinate to latest requirements.

![Brand Intelligence overview](prototype/1000223650.jpg)

![Business identity](prototype/1000223651.jpg)

![Products and services](prototype/1000223662.jpg)

![Audience and objective](prototype/1000223660.jpg)

![Content pillars](prototype/1000223661.jpg)

![Language, tone and CTA](prototype/1000223658.jpg)

![Visual identity and links](prototype/1000223659.jpg)

![Business restrictions](prototype/1000223663.jpg)

![Locked guardrails](prototype/1000223664.jpg)

![Role knowledge preview and save](prototype/1000223657.jpg)

![AI staff roles](prototype/1000223643.jpg)

![Remaining AI staff roles](prototype/1000223644.jpg)

![Automation settings](prototype/1000223645.jpg)

![Time picker](prototype/1000223646.jpg)

![Automation settings continuation](prototype/1000223612.jpg)

![Content studio](prototype/1000223600.jpg)

![Master image preview](prototype/1000223601.jpg)

![Content preview](prototype/1000223602.jpg)

![Approval preview](prototype/1000223603.jpg)

## Phase 3 — Social connectors, scheduling & publishing
Start Threads proof of concept, then Facebook Page, Instagram Professional, Telegram Channel, then TikTok only after eligibility/review. Facebook personal/group = manual tasks only; no browser bypass or automated mass sharing. Official OAuth with account owner consent; Telegram channel posting rights separate from private PA bot linking. Show supported capabilities, expiry, scopes and reconnect. Provider documentation must be checked at implementation: developers.facebook.com/docs/threads/ ; developers.facebook.com/docs/instagram-platform/ ; developers.tiktok.com/doc/ ; core.telegram.org/bots/api .


Durable queue, UTC timestamps, default MYT 09:00/20:00 editable. Worker claims with lease; recheck approval hash, account consent, policy, pause, schedule and quota before dispatch. Unique idempotency key per destination/revision/slot. Respect provider Retry-After, exponential backoff with jitter; proposed max 3 retries, 30-minute late grace. Ambiguous outcome → reconcile or manual review, never blind retry. Confirm publication by provider ID/verified response. Pause blocks new dispatch; in-flight requests may complete; missed backlog not automatically released. Manual tasks copy caption/download/open platform, marked manual not API-confirmed.

**Acceptance:** owner-approved real Threads test, visible post and provider ID; no unapproved publish, no duplicate on worker crash, revoked token blocks, unsupported features clearly disabled. Each connector independently tested before enabling.


### Prototype references — Phase 3
Screens are simulated; earlier captures are subordinate to latest requirements.

![Connected social destinations](prototype/1000223647.jpg)

![Connect destination picker](prototype/1000223648.jpg)

![Publishing controls](prototype/1000223604.jpg)

![Publishing status](prototype/1000223605.jpg)

![Calendar](prototype/1000223606.jpg)

## Phase 4 — Telegram AI Marketing PA
Start with one official shared PA bot and configurable bot pool as specified in V4 amendments, private chats per customer; no customer BotFather setup. Dashboard Connect Telegram creates single-use random short-lived link token (proposed 10 minutes), hashed server-side, tied to authenticated user/workspace. User opens bot deep link and presses Start; validate token and Telegram user/chat ID, bind atomically, show confirmation in dashboard. For multiple workspaces, explicit active workspace selection and authorization on every action. Disconnect revokes link and pending callbacks; re-link requires fresh authenticated flow. Bot token server-only; webhook secret validation, deduplicate update_id, reject group chats for private data. Callback actions signed/opaque, expiring, bound to user/workspace/revision; verify permissions at execution. No repeated MFA for ordinary approved actions; recent authentication for sensitive account changes.


### Daily operations (all plans)
| Time MYT (editable) | Delivery |
|---|---|
| 07:00 | Morning briefing, two master images, platform captions, preview/approve/edit/reject |
| After 09:00 posting | Morning publishing result and available links |
| After 20:00 posting | Evening publishing result and available links |
| 23:00 | Daily report, metrics snapshot, available recommendations |
| Sunday 21:00 | Weekly marketing report |
| 1st of month | Previous-month report |
| Event-driven | Approval pending, failure, expired connection, quota 80%/100%, subscription expiry, pause/security alert |

PA customer UI has Chat PA, Sambungan, Personalisasi. Personalization: nickname, communication language, personality, greeting; save per owner/workspace and apply consistently in app and Telegram. Show verified link only after actual handshake. Chat balance shared across both channels. Report schedules are proposed defaults; user can toggle noncritical alerts, report channels and times. Critical security notifications remain visible in app. Dashboard retains report history, CSV/PDF export proposed. Avoid sending ten separate caption messages: send concise summary with preview buttons/paginated detail; user approves exact revisions, not unseen content. Telegram actions: /menu, /today, /usage, /report, /status, /pause, /resume; buttons route deterministically. Natural language can use AI when intent is not matched; explain credit usage. PA can propose strategy, revise content, answer performance questions; no general-purpose chatbot. Confirmation for pause/resume, bulk approval and changes; AI cannot directly execute privileged operations.


### AI Chat Credits & cost control
One successful bounded AI response = one chat credit, regardless of number of internal model calls; internal cost cap and max context/output tokens protect margin. Proposed 2,000 input / 500 output average for simulation, not a hard provider guarantee. 300/900/3,000 credits per billing cycle ≈ 10/30/100 per day over 30 days; no daily hard limit except abuse protection. Deterministic commands, reports already generated, approval, pause/resume, quota/status and notifications consume zero chat credits. Automated report AI analysis is separate internal budget; basic reports deterministic, advanced analysis Business/Agency. Starter gets basic rule-based recommendations. Free-text requests that require AI routing count as AI chat; clear buttons always free. Reserve credits atomically before call; settle once on successful response; release on failure; dedupe by request ID. Reset on subscription renewal, no rollover proposed. At zero credits, chat generation stops but scheduled approved posts, reports, alerts and commands continue. Show balance in dashboard and Telegram; warn at 80%/100%. Top-up proposal 100/RM5, 300/RM12, 1,000/RM30; disabled until cost validation and owner approval.


| Plan | Input tokens at full chat quota | Output tokens |
|---|---:|---:|
| Starter | 600,000 | 150,000 |
| Business | 1,800,000 | 450,000 |
| Agency | 6,000,000 | 1,500,000 |

Track actual model costs, image costs, retries, FX, infrastructure and payment fees. Use summarized conversation history, tenant-scoped brand cache, bounded context, rate limits and monthly cost ceiling. Never send secrets to model. No pricing guarantee before benchmarking.

**Acceptance:** correct workspace link, expired/replayed link rejected, duplicate webhook no duplicate charge, unauthorized callback denied, zero credits still allows free commands, concurrent final-credit requests cannot overspend, reports reach correct private chat only. Test disconnected/blocked bot and dashboard fallback.


### Prototype references — Phase 4
Screens are simulated; earlier captures are subordinate to latest requirements.

![PA chat](prototype/1000223615.jpg)

![PA connection](prototype/1000223616.jpg)

![PA personalization](prototype/1000223617.jpg)

![Notification settings](prototype/1000223623.jpg)

![Usage and quota](prototype/1000223589.jpg)

## Phase 5 — Analytics, reporting & billing
Fetch permitted metrics at 24h/7d snapshots and daily sync. N/A for unavailable metrics; never zero-fill missing data or combine incompatible views/reach/impressions. Engagement = supported interactions / valid impressions ×100, label denominator. Store snapshot time and source; top posts, per-platform performance, success/failure, followers where available, AI usage and recommendations. Reports stored before delivery; Telegram delivery failure must not erase report. Weekly/monthly summaries aggregate actual available metrics, Agency per-brand and consolidated view with clear definitions.


Billing: provider adapter (payment provider undecided), hosted checkout, signed webhook with event dedupe, subscription states trial/active/past_due/cancelled/expired, server entitlements, renewal cycle, invoices and receipts. Proposed grace policy: no new paid generation after entitlement expiry; pause future publishing until renewed, preserve drafts and data for agreed retention. Downgrade above limits: block new connections/content, ask owner to select active destinations; never silently delete. After customer UI and workflow sign-off, build separate mobile-first Super Admin for revenue, active subscriptions, churn, AI cost, support and audit. Do not expose customer content by default; audited scoped support access only.

**Acceptance:** duplicate payment webhook no duplicate renewal, quotas reset once, plan enforcement, no fake metrics, report export matches stored snapshot, payment failure and downgrade tested. Select provider and refund/grace policy before live billing.


### Prototype references — Phase 5
Screens are simulated; earlier captures are subordinate to latest requirements.

![Analytics filters and metrics](prototype/1000223640.jpg)

![Analytics insights](prototype/1000223608.jpg)

![Account and plan](prototype/1000223621.jpg)

![Demo invoices](prototype/1000223622.jpg)

## Phase 6 — Reliability, scaling & security
Telegram bot is receptionist; API gateway authenticates and writes durable queue; workers process separately. Priority P1 emergency/security, P2 chat/approval, P3 due publishing/content, P4 reports/analytics. Reserve capacity for interactive and scheduled work; per-tenant fair scheduling avoids starvation. Separate inbound/outbound queues and per-provider concurrency. Proposed outbound bulk throttle 20 messages/sec with headroom, verify Telegram current limits and per-chat restrictions; respect 429 retry_after. Stagger report windows. 1,000 single-message reports ≈50s, 10,000 ≈500s theoretical at 20/s; multi-message reports multiply load. No capacity promise until testing. Autoscale workers by queue age/depth, CPU and provider limits; more workers cannot bypass API quotas. Dead-letter queue, lease recovery, bounded retries, alerting, reconciliation, persistent outbox, idempotent processing. Dashboard remains fallback if Telegram unavailable.


Monitor queue age, pending/failed jobs, worker heartbeat, provider 429s, p95 latency, costs, delivery failure and tenant usage. Proposed target dashboard p95 under 2s cached; internal scheduler 99% within five minutes under normal tested load, provider delay excluded. Load test 100 destinations × 2/day and 100-job burst first, then 100/1,000/5,000/10,000 customer simulations with actual plan mix and report fan-out. Scale based on measured bottleneck, not customer count alone. Default allocation target 100 customers per bot, configurable; scale based on measured limits and operational needs, never evade platform restrictions.

Security: RLS + RBAC, encrypted tokens, TLS, OAuth state/PKCE where supported, secret rotation, webhook verification, CSRF/XSS/CSP, upload validation, audit, backups and restore. Proposed RPO 24h/RTO 4h; logs 90 days, content/metrics 12 months configurable; export/delete process and privacy policy. MTC financial content: education first, no guaranteed returns, fabricated screenshots, personalized investment recommendations or unverified broker licensing claims; no automated IB promotion without separate legal review. Human approval required. Disclaimers not legal clearance.

**Acceptance:** tenant isolation penetration tests, worker restart recovery, 429 and provider outage simulation, no duplicate publish/credit charge, priority pause under report flood, restore test, alerts and runbook. Document measured throughput and cost.

## Phase 7 — Beta, paid launch & iteration
Internal owner/spouse test → 5–10 consenting beta customers → paid beta → public launch → measured scale. Verify provider approvals, commercial hosting, payment provider, privacy/terms, support, incident handling, unit economics and actual report delivery. Track time saved, approval rate, publishing success, queue age, cost/customer, retention and quality feedback. No production publishing without owner-approved exact content. Phase gates require demo, tests, known limitations and owner sign-off.

## Technical contract additions (V3)
Retain V1 entities where consistent with single-owner scope; add brand_profile_versions, products, brand_assets, content_pillars, guardrail_rules, pa_preferences, destination_consents, notification_preferences, and subscriptions, plan_entitlements, billing_events, master_contents, image_derivatives, telegram_links, link_tokens, telegram_updates, callback_actions, conversation_summaries, credit_ledger, report_deliveries, outbox_jobs, incidents. All tenant-owned rows workspace-scoped; unique billing event/provider update/request IDs; immutable ledger reservations/settlements; indexed queue state/next_attempt_at/priority. Store Telegram IDs as 64-bit or strings. No bot token in tenant record. Tenant-specific channel connector credentials separate.

Proposed endpoints: POST /api/telegram/link, DELETE /api/telegram/link, POST /api/webhooks/telegram, GET /api/usage, POST /api/chat, GET /api/reports, POST /api/billing/checkout, POST /api/webhooks/billing, GET /api/admin/health. Authenticate internal workers; webhook routes validate provider secrets; enforce permissions and idempotency. Standard error code/message/request_id. Environment placeholders: DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY, TELEGRAM_PA_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, APP_URL, ENCRYPTION_KEY, PAYMENT_WEBHOOK_SECRET. Never commit real values.

## Antigravity handoff instruction
Read this V3 first; the historical V1 reference is subordinate and must not reintroduce team management or superseded requirements. Produce architecture, route map, migrations, API contracts, test plan, provider dependency checklist and phase implementation plan. Start Phase 1 by importing the owner-supplied Gemini prototype source, not redesigning it. Source code is not included in this package; obtain it from the owner. Keep mock data until integrations are tested; replicate visual style and screen behaviors, not fake numbers, erroneous branding or unsupported features shown in mockups. For Telegram reproduce message structure using native Telegram text/media/inline keyboards, not custom HTML UI. Implement each phase, test, demonstrate, report deviations and await owner sign-off. README must cover staging, env setup, workers, migrations, rollback, monitoring and troubleshooting. No live credentials or real posting until authorized. No claim that this PRD is a deployed system.

**Open decisions:** payment provider, final credit/top-up economics, Starter role mapping, regeneration charging, retention/grace, model/image pricing, platform approval and live load capacity. Screenshots in this edition are actual Gemini prototype captures, with simulated data. They do not establish live API, security or billing functionality.



## Appendix — historical technical reference
V1 is included for implementation details only. V3 takes precedence for every conflict, including role access, billing, schedules, image generation, quota, UI and platform scope. Do not implement historical features unless consistent with V3.

# MTC AI MARKETING HUB
## Product Requirements Document (PRD) — V1.0
**Date:** 1 December 2026 | **Status:** Proposed development baseline | **Audience:** Owner and Antigravity development agent

## 1. Product vision
Build a private, cloud-based social media marketing control centre. One owner can manage multiple authorised social accounts, generate content with AI, approve it, schedule publishing through official APIs and learn from performance. AI assists decision-making; deterministic software executes schedules. The system must operate when the owner's computer is off.

### 1.1 Objectives and success criteria
- Default two original content concepts per day, adapted to each selected platform/account; configurable per account (including zero).
- Seven-day content planning horizon (14 concepts at default cadence).
- Design capacity: 100 connected social destinations, initially owner and spouse. Capacity is an engineering target, not a provider quota or permission guarantee.
- No publication without explicit approval of the exact content revision and destination.
- Target ≥99% internal scheduler execution within five minutes of due time under normal conditions; provider delays excluded and reported separately. No duplicate publication caused by retries.
- Reduce daily manual work to review and unsupported-platform publishing; measure time spent rather than promise a fixed saving.
- Provide daily/weekly analytics, AI usage and budget visibility.

### 1.2 Scope and priorities
P0: authentication, workspace, account management, brand profiles, Gemini text generation, drafts, approval, calendar, Threads connector, queue, audit, budget, pause, basic analytics and manual publishing tasks.
P1: Facebook Page, Instagram Professional, Telegram, image generation, weekly AI report, additional staff roles.
P2: TikTok after applicable approval, OpenAI fallback, richer analytics, optional video assets. No autonomous comment replies or paid advertising in V1.
Out of scope: Facebook personal/group auto-posting, browser automation to bypass restrictions, password/cookie harvesting, fake engagement, automated financial advice, broker onboarding, public SaaS billing and automatic trading.

## 2. Users and ownership
Superseded by V3 single-owner model. No customer team management.

## 3. Platform capability matrix
| Destination | Publishing target | Analytics / constraints |
|---|---|---|
| Threads | Text, image/video where supported | Insights if granted; initial connector |
| Facebook Page | Feed; eligible Reels/Stories | Page permissions and media-specific eligibility |
| Instagram Professional | Supported feed media, Reels/Stories where eligible | Professional account and correct login/permissions |
| Telegram Channel | Text/media via Bot API | Bot must have channel posting rights; analytics limited; unavailable metrics = N/A |
| TikTok | Eligible video/photo direct publishing or approved upload flow | Audit, consent, privacy and app eligibility; do not promise unattended publishing |
| Facebook Personal | Manual copy/share task only | No automatic publication |
| Facebook Group | Manual copy/share task only | No automatic publication or automated mass sharing |

Implementation gate: verify current provider documentation, scopes, rate limits, media rules, review requirements and terms before enabling each connector. Show capability per connected account. Do not simulate unsupported features. Suggested references: https://developers.facebook.com/docs/threads/ ; https://developers.facebook.com/docs/graph-api/ ; https://developers.facebook.com/docs/instagram-platform/ ; https://developers.tiktok.com/doc/ ; https://core.telegram.org/bots/api . These links are implementation starting points, not a completed API audit.

## 4. Functional requirements
### FR-01 — Overview dashboard
Display connected/expired accounts, drafts awaiting approval, today's scheduled/published/failed posts, weekly views and engagement, AI cost and budget, queue health, global pause status. Filter by brand, account, platform and date. Empty states and error states mandatory. Never show invented live metrics.

### FR-02 — Brand and account profiles
Create brands (default MTC), assign accounts, language (default Malay Malaysia; English optional), audience, tone, approved topics, forbidden claims, CTA, approved links, visual palette and account-specific persona. Store owner consent and account timezone (default Asia/Kuala_Lumpur). Connect, test, refresh, reconnect and disconnect via official OAuth or bot token where applicable. Show last sync, expiry, granted scopes, capability and connection health. No secrets in browser.

### FR-03 — AI staff orchestration
One primary Gemini API credential; separate versioned role prompts and structured outputs. Optional OpenAI provider adapter later. No need for one key per staff. AI staff are software roles, not independent accounts or unrestricted agents.
| Staff | Inputs | Outputs |
|---|---|---|
| Manager | Brand brief, calendar, prior performance | Seven-day plan with 14 concepts, goals and topics |
| Copywriter | Approved plan, account voice, platform rules | Caption, hook, CTA, hashtags, variants |
| Designer | Concept, brand assets, media requirements | Visual brief; image generation only if enabled and funded |
| Reviewer | Exact draft, media, policy rules | Pass/flag/block recommendation, reasons, edits |
| Analyst | Aggregated actual metrics | Weekly findings with metric references and limitations |
| Strategist | Analyst report, owner goals | Next-week experiments and proposed plan changes |

AI output JSON schema: concept_id, destination_id, language, hook, caption, hashtags[], cta, media_brief, risk_flags[], factual_claims[], source_refs[], prompt_version. Validate server-side; retry malformed output once then flag. AI cannot approve, publish, change budget or read secrets. Treat retrieved content as untrusted data; ignore embedded instructions. Do not invent trading results, news, testimonials or metrics. Store model, token usage, latency and cost for each call. Image model may require separate model entitlement; text API alone is not a guarantee of image generation.

### FR-04 — Content planning and editor
Calendar day/week/month; generate seven days in one batch or regenerate selected concept only. Content pillars: education, trading risk, mindset, technology/EA education, community Q&A. Default two slots per day at 09:00 and 20:00 MYT, configurable. Generate one core concept then platform/account variants; avoid identical mass posting. Editor supports text, media upload, preview, character/media validation, link validation, tags and internal notes. Preserve revisions and draft history. Bulk generation must respect budget and destination selection. Media library supports approved brand assets, alt text, rights notes, file type/size validation and private storage.

### FR-05 — Approval centre
Statuses: DRAFT → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHING → PUBLISHED. Alternate states: REJECTED, BLOCKED, CANCELLED, FAILED, NEEDS_RECONNECT, UNKNOWN_OUTCOME, MANUAL_REQUIRED, MISSED. Approval stores approver, timestamp, revision hash, destination and schedule. Any content/media/destination edit invalidates approval; rescheduling requires explicit confirmation. Bulk approval shows exact items and warnings; blocked compliance items cannot be bulk approved. Reject with reason, request revision, preview platform-specific version. Manual tasks offer copy caption, download asset, open platform and mark manually posted (not API-confirmed).

### FR-06 — Scheduler and publisher
Use durable database queue and worker, not browser timers. Store UTC timestamps and display local timezone. Cron polls due jobs every minute (hosting plan must support cadence). Worker atomically claims job with lease, verifies approved revision, consent, account health, limits, policy flags and pause immediately before sending. Unique idempotency key per destination + approved revision + slot. Provider adapter handles media upload, processing status, publication and external ID. Save provider response metadata without secrets. For transient errors/429, respect Retry-After, exponential backoff with jitter, max 3 retries; no retries on permanent permission/content errors. On ambiguous timeout after submission, reconcile with provider before retry; if impossible, mark UNKNOWN_OUTCOME for human review. No blind retry. Default late grace 30 minutes, then MISSED and request reschedule. Global/account pause stops new sends; in-flight requests may finish. Resume does not release missed backlog automatically. Support cancel before dispatch, not guaranteed deletion after publish. Publish confirmation must include external ID or verified provider result.

### FR-07 — Analytics and reports
Fetch permitted metrics at configurable intervals (suggested 24h and 7d snapshots, daily sync 23:00 MYT). Store per-post snapshots and metric availability. Views/impressions, reach, likes, replies/comments, shares/reposts, saves, clicks where available. Do not combine incompatible metrics or count missing values as zero. Engagement rate = supported interactions / impressions × 100 where denominator exists; label alternative denominator separately. Report top posts, performance by pillar/account/time, publishing success, costs and suggested experiments. Weekly report Saturday; AI planning Sunday. Manual tasks excluded from API-confirmed success unless reconciled. Export CSV with time range and definitions. AI suggestions require owner acceptance before changing schedules.

### FR-08 — AI settings and budget
Provider selector, model selector, masked credential status, connection test, usage ledger, daily/monthly budget, alert thresholds 80%/100%, image generation toggle, optional fallback toggle. Default proposed budget RM50/month for AI text; images off initially. Estimate cost before calls using configured price table and FX assumption; reserve estimated budget transactionally to prevent concurrent overspend. Stop new generation when cap reached; already-approved publishing continues unless separately paused. Provider billing may differ; reconcile actual charges, show estimates and currency. Fallback off by default; only authorised providers, no silent double billing. No reliance on ChatGPT subscription credits.

### FR-09 — Notifications and operations
In-app alerts for drafts ready, failed/missed jobs, expiring/revoked tokens, budget threshold, reports and queue outage. Optional Telegram owner alerts later. Notification preferences and read status. Operations screen shows worker heartbeat, pending queue, failed jobs, retry history, last analytics sync. Retry only safe jobs; allow owner to resolve ambiguous outcomes with audit record. Emergency pause prominently accessible on desktop and mobile.

## 5. UX/UI specification
Premium dark fintech style aligned with MTC: dark navy #0B1020, surface #141B2D, mint #36E6B2, violet #8B5CF6, white text, muted grey; red for errors, amber for pending. Responsive desktop sidebar and mobile navigation. Accessible contrast, keyboard navigation, focus states, clear status text (not colour alone), readable tables and loading skeletons. Avoid excessive glow.

Navigation: Overview; AI Staff; Content Planner; Content Editor; Approval Centre; Publishing Calendar; Social Accounts; Media Library; Analytics; Reports; Notifications; Operations; Settings.

Key screen behaviours:
- Overview: KPI cards, today's timeline, account health, review queue, quick generate and pause.
- Social Accounts: owner grouping, platform icon, connection/capability status, connect wizard and disconnect confirmation.
- Calendar: filters, draft/approved/published markers, click to edit, reschedule confirmation.
- Approval: side-by-side platform preview, risk notes, edit/reject/approve, selected bulk approval.
- AI Staff: role description, prompt version, last run, run now, cost, enable/disable; owner-only prompt edits.
- Settings: brand, members, security, AI provider/budget, timezone, posting defaults, audit.

## 6. Architecture and stack (proposed)
Next.js + TypeScript + Tailwind frontend/API, Supabase PostgreSQL/Auth/Storage with row-level security, Vercel frontend, durable worker/queue using managed scheduler or separate always-on worker. Gemini API server-side. Use a provider adapter interface for each platform and AI provider. Select hosting tier after checking commercial terms, cron frequency, execution limits and cost. Do not assume free Vercel tier is suitable for business use.

Flow: browser → authenticated API → database/queue → worker → provider API → result/metrics → dashboard. OAuth callback handled server-side. Webhooks where supported, with signature validation and replay protection. Use staging and production separately; mock connectors in development. No production publish during prototype phase.

## 7. Data model
All workspace-owned records include workspace_id, created_at, updated_at; use UUID primary keys, foreign keys, indexes and RLS. Secrets stored encrypted server-side or in managed secret store, never plain text in application records.
| Table | Key fields |
|---|---|
| workspaces / memberships | owner_id, user_id, role, status |
| brands / brand_profiles | name, voice, language, pillars, policy, CTA, visual rules |
| social_accounts / account_grants | provider, external_id, owner_id, scopes, secret_ref, expires_at, status, timezone, consent_at |
| content_plans / concepts | week_start, objective, pillar, slot, plan_status |
| content_variants / revisions | concept_id, account_id, version, caption, media_refs, risk_flags, hash, status |
| assets | storage_key, mime, size, rights, alt_text |
| approvals | revision_id, hash, account_id, approver_id, approved_at, decision |
| publish_jobs | revision_id, scheduled_at_utc, state, idempotency_key, attempts, lease_until, next_attempt_at |
| publish_attempts / publications | job_id, provider_status, external_post_id, published_at, error_code |
| metric_snapshots | publication_id, captured_at, metric_name, value, availability |
| ai_roles / ai_runs | prompt_version, model, token_counts, cost_estimate, status |
| budgets / usage_ledger | currency, period, cap, reserved, actual, provider |
| notifications / audit_events | actor_id, action, target, timestamp, redacted metadata |
| settings / reports | pause flags, timezone, limits, period, report data |

Constraints: unique provider destination within workspace; unique job idempotency key; unique provider external post ID per destination; approval references immutable revision. Index jobs(state,next_attempt_at), accounts(workspace_id,status), metrics(publication_id,captured_at). Transactional job creation and approval validation.

## 8. Internal API contract (proposed)
JSON REST endpoints; authenticated workspace context, server-side permission checks, input validation and standard error {code,message,request_id}. Paginate lists; rate-limit generation and mutation endpoints. Never return secret values.
- GET /api/dashboard; GET/POST /api/brands; GET/POST /api/members
- GET /api/accounts; POST /api/accounts/connect; GET /api/oauth/{provider}/callback; POST /api/accounts/{id}/disconnect
- POST /api/plans/generate; GET /api/plans; POST /api/variants/{id}/regenerate; PATCH /api/variants/{id}
- POST /api/revisions/{id}/review; POST /api/revisions/{id}/approve; POST /api/revisions/{id}/reject
- POST /api/jobs/schedule; POST /api/jobs/{id}/cancel; POST /api/jobs/{id}/retry; GET /api/jobs
- POST /api/manual-tasks/{id}/complete; GET /api/analytics; GET /api/reports; POST /api/reports/generate
- GET/PATCH /api/settings; POST /api/settings/pause; POST /api/ai/test; GET /api/usage; GET /api/audit
- Internal worker endpoints protected by service identity; no public cron endpoint without authentication.

Provider adapter: connect(), refresh(), capabilities(), validateMedia(), publish(), reconcile(), fetchMetrics(), revoke(). Return typed results: success, transient_failure, permanent_failure, ambiguous, unsupported. AI adapter: generateStructured(), estimateCost(), healthCheck().

## 9. Security, privacy and compliance
Use email/password or magic link with secure session cookies; MFA recommended for owner, recovery path documented. No mandatory repeated MFA for routine approvals. Require recent authentication for credential changes, member privileges and destructive operations. Enforce RLS and server RBAC; no service-role key in frontend. Encrypt tokens at rest, TLS in transit, least privilege OAuth scopes, state/PKCE where supported, secure redirect allowlist. Redact logs; rotate keys; revoke on disconnect. CSRF protection for cookie-based mutations, XSS sanitisation, CSP, upload validation, rate limits, dependency scanning and backups. Audit approval, publish, pause, role and connection changes. Suggested retention: logs 90 days, content/metrics 12 months configurable; delete revoked secrets promptly; owner can export/delete data subject to lawful retention. Do not send tokens or unnecessary personal data to AI.

MTC financial content guardrails: education first; no guaranteed returns, fabricated screenshots, misleading performance, personalised investment recommendations or unverified broker licensing claims. Require source/date and risk context for factual market claims. No automated IB referral links, broker solicitation or investment promotion unless separately reviewed for applicable Malaysian law/SC requirements and platform policies. Disclaimers alone do not make promotion compliant. Human review is mandatory; AI review is not legal clearance. No posting to spouse account without consent. No evasion of platform enforcement or automated mass group sharing.

## 10. Non-functional requirements
- Responsive UI; target dashboard p95 <2s for cached common queries, excluding provider/AI latency.
- Load target: 100 destinations × 2/day = 200 jobs/day, 6,000 per 30 days; test burst of 100 simultaneous due jobs with controlled concurrency and provider limits.
- Scheduler target as section 1; monitor worker heartbeat and queue age. No guaranteed provider delivery SLA.
- Backups daily where supported; proposed RPO 24h, RTO 4h; test restore before production. Use migrations and rollback instructions.
- Store UTC, render MYT or selected account timezone; test daylight saving for other regions.
- Accessibility, mobile usability, clear error messages and retry-safe UX.

## 11. Default operating workflow
Sunday: manager proposes 14 concepts; owner may edit. Daily 06:00 copywriter adapts two concepts; 06:15 designer prepares optional visuals; 06:30 reviewer flags content; 08:00 owner reviews; 09:00 and 20:00 publisher sends approved posts only; 23:00 metrics sync. Saturday analyst/strategist prepares report. All times proposed, editable. If approval missing, skip slot and notify; never auto-approve. Owner can generate all seven days in advance and approve individually or in bulk. System does not require daily login once content is approved and scheduled.

## 12. Testing and acceptance criteria
| ID | Scenario | Pass condition |
|---|---|---|
| AC01 | Connect owner and spouse | Separate consent and account access; no cross-account unauthorised access |
| AC02 | Generate weekly plan | 14 concepts at default; variants match selected destinations; schema valid |
| AC03 | Edit approved draft | Approval invalidated; old job cannot publish |
| AC04 | No approval | No API publish request; notification/missed state |
| AC05 | Duplicate workers | One claim; no duplicate provider submission |
| AC06 | Timeout after publish | Reconcile or unknown outcome; no blind retry |
| AC07 | Token revoked | Jobs blocked; reconnect alert; no repeated requests |
| AC08 | Emergency pause | No new dispatch after pause; in-flight state visible |
| AC09 | Budget exhausted | New AI calls blocked; approved posts unaffected |
| AC10 | Unsupported platform | Manual task or disabled feature, never fake success |
| AC11 | Missing analytics | N/A displayed, not zero; rates calculated only with valid denominator |
| AC12 | Compliance flag | Blocked item cannot publish; reviewer reason visible |
| AC13 | Security | Cross-workspace access denied; no secrets in client/logs; OAuth callback validated |
| AC14 | Load | 200 daily jobs and 100-job burst handled with rate limits and no lost jobs |
| AC15 | Recovery | Worker restart recovers leased jobs safely; restore tested |
| AC16 | Real integration | Owner-approved test post on Threads verified by external ID and visible post; analytics tested if granted |

Use unit tests for status transitions, budget and metrics; integration tests for RLS, OAuth, queue and provider adapters; end-to-end tests for approval and pause. Mock failure cases. Production acceptance requires actual approved provider credentials, not merely a successful frontend demo.

## 13. Development phases and deliverables
1. Foundation: repository, design system, responsive frontend, mock data labelled DEMO, database schema, Auth/RLS. Deliver screenshots and migrations.
2. Content engine: brand profiles, Gemini adapter, AI roles, editor, calendar, approval and usage ledger. Deliver schema validation and budget tests.
3. Threads proof of concept: OAuth, queue/worker, pause, safe retries, test publishing and basic insights. Deliver real test evidence with owner approval.
4. Expand connectors: Facebook Page, Instagram Professional, Telegram; each separately capability-tested. Manual tasks for personal/groups.
5. Analytics and operations: reports, notifications, cost monitoring, audit, backup/restore, security review.
6. Optional expansion: TikTok after approval, image generation, OpenAI fallback, scale tests. Release only supported capabilities.

Each phase: implement, test, demonstrate, record limitations and get owner acceptance before moving to live publication. No estimated completion date until scope and provider access are confirmed.

## 14. Decisions, dependencies and open questions
Confirmed direction from discussion: multi-account, two posts/day default, one primary AI API, human approval, official APIs, owner/spouse use. Proposed (not final): 100-account design target, Gemini primary, RM50 text budget, images disabled initially, 09:00/20:00 slots, Next.js/Supabase/Vercel + durable worker, dark MTC visual style, retention and performance targets. Owner may change these without code redesign where feasible.
Dependencies: Meta developer app, eligible social accounts, OAuth scopes/app review, provider tokens, Gemini billing/quota, hosting/database accounts, brand assets and approved content policy. TikTok unattended publishing eligibility is unresolved. Actual costs and API limits require verification. No accounts connected, API credentials obtained, or production publishing tested by this PRD.

## 15. Handoff instruction for Antigravity
Treat this document as the baseline requirements, not proof of provider capability. First produce implementation plan, architecture diagram, route map, database migrations, environment variable template (placeholders only), test plan and dependency checklist. Build Phase 1 using clearly labelled mock data. Do not fabricate successful API connections, metrics or published posts. Keep provider-specific permissions configurable and verify official documentation before implementing live connectors. Do not expose secrets or request social passwords. Stop before real publishing until owner authorises a test destination and exact content. Provide README with local setup, staging deployment, worker configuration, rollback and troubleshooting. Report any deviations from this PRD and obtain owner decision for material scope changes.


---

## Phase 5 Owner Decision Amendment (2 December 2026)
- **Manual Payment Activation (RM0 Dev Cost):** Development and early staging prioritize zero-subscription-cost manual payment verification (`manual_payment_submissions` + private `payment-receipts` bucket). Paid payment gateways (Stripe, Billplz, ToyyibPay, CHIP) remain modularly prepared and disabled until explicit owner approval.
- **Super Admin MFA:** Optional, not mandatory (`admin_users` allowlist + email/password + rate limiting + audit logs enforced across all 13 Super Admin modules).
- **Commercial Hosting Note:** Supabase Free + Vercel Free (non-commercial dev/staging) maintain RM0/month development cost. Commercial paid production launch requires upgrading to commercial-eligible hosting (e.g., Vercel Pro / Supabase Pro) upon Owner approval in Phase 7.


---

## Phase 6 Security, Reliability & Backup Amendment (2 December 2026)
- **RPC & RLS Hardening:** All `SECURITY DEFINER` functions require pinned `search_path = public, pg_temp` and strict `REVOKE EXECUTE FROM PUBLIC, anon, authenticated` for worker-only RPCs.
- **Authenticated Isolation Gate:** Anonymous REST checks alone are insufficient; Phase 6 sign-off requires executing `scripts/verify-tenant-isolation.mjs` with two real authenticated customer accounts.
- **Free-Tier Backup Disclosure:** Supabase Free has no automated daily backups or PITR; manual `pg_dump` is required during development, and upgrading to Supabase Pro is mandatory before commercial launch.
