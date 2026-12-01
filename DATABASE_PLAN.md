# MTC AI Marketing Hub — Database Schema & Multi-Tenant Isolation Plan

**Database Engine:** Supabase PostgreSQL 15+  
**Isolation Strategy:** Shared Database, Strict `workspace_id` + `owner_id` Row Level Security (RLS) + Server-Side Entitlement & Ownership Verification  
**Timestamps:** All stored as `TIMESTAMPTZ` (UTC); rendered in `Asia/Kuala_Lumpur` (MYT) or account timezone.

---

## 1. Multi-Tenant & Ownership Model (PRD V4.0)

- **Single Workspace Owner Model:** No customer `team_members` or `invitations` tables. Each customer account (`profiles.id = auth.users.id`) holds one active `subscriptions` record.
  - **Starter / Business:** 1 `workspaces` row per customer (`multi_brand = false`).
  - **Agency:** Multiple `workspaces` rows per customer sharing subscription-level quotas (`multi_brand = true`).
- **Separate Super Admin Identity:** Privileged platform operators are stored in `admin_users` (linked to `auth.users.id`) with mandatory MFA (`auth.jwt()->>'aal' = 'aal2'`). Customer tables are never queried with `service_role` in customer API routes.

---

## 2. Core Database Schema (Grouped by Domain)

### 2.1 Identity, Plans & Subscriptions (Phase 1 & 5)
| Table | Key Columns | Constraints & Notes |
|---|---|---|
| `profiles` | `id (UUID PK, FK auth.users)`, `customer_code (TEXT UNIQUE)`, `full_name`, `email`, `status (active/suspended)`, `last_active_at`, `created_at`, `updated_at` | `customer_code` e.g. `CUST-1001`. |
| `admin_users` | `id (UUID PK, FK auth.users)`, `role (super_admin/support)`, `mfa_enforced (BOOL DEFAULT true)`, `is_active`, `created_at` | Strictly isolated from customer profiles. |
| `plan_versions` | `id (UUID PK)`, `plan_code (starter/business/agency)`, `version (INT)`, `price_myr (NUMERIC)`, `social_limit`, `content_limit`, `image_limit`, `ai_staff_count`, `chat_credits_limit`, `multi_brand (BOOL)`, `advanced_analytics (BOOL)`, `effective_from`, `is_active` | Versioned plans so edits never silently break existing active subscriptions. |
| `subscriptions` | `id (UUID PK)`, `owner_id (UUID FK profiles)`, `plan_version_id (UUID FK)`, `status (trial/active/past_due/cancelled/expired)`, `current_period_start`, `current_period_end`, `provider_customer_id`, `provider_subscription_id`, `created_at`, `updated_at` | Single source of truth for entitlements. |
| `billing_events` | `id (UUID PK)`, `provider`, `provider_event_id (TEXT UNIQUE)`, `subscription_id`, `event_type`, `amount_myr`, `status`, `payload_redacted (JSONB)`, `processed_at` | `UNIQUE(provider, provider_event_id)` prevents duplicate renewals. |
| `credit_ledger` | `id (UUID PK)`, `owner_id`, `workspace_id (NULLABLE)`, `subscription_id`, `entry_type (cycle_grant/reservation/settlement/refund/admin_add/admin_deduct/topup)`, `credit_type (chat/content/image)`, `delta (INT)`, `balance_after (INT CHECK >= 0)`, `request_id (TEXT UNIQUE)`, `reason`, `actor_id`, `created_at` | Immutable append-only ledger. `CHECK (balance_after >= 0)` enforces non-negative balance at DB level. |

### 2.2 Workspaces & Brand Intelligence (Phase 1 & 2)
| Table | Key Columns | Constraints & Notes |
|---|---|---|
| `workspaces` | `id (UUID PK)`, `workspace_code (TEXT UNIQUE)`, `owner_id (UUID FK profiles)`, `name`, `industry`, `lifecycle_status (active/suspended)`, `automation_status (active/paused/issue)`, `daily_gen_enabled (BOOL)`, `morning_time_myt`, `evening_time_myt`, `daily_master_count (INT DEFAULT 2)`, `owner_approval_required (BOOL DEFAULT true CHECK = true)`, `created_at`, `updated_at` | Separate `lifecycle_status` vs `automation_status`. `owner_approval_required` locked true. |
| `brand_profile_versions` | `id (UUID PK)`, `workspace_id (FK)`, `version (INT)`, `brand_name`, `niche`, `business_desc`, `website_url`, `landing_url`, `target_audience`, `primary_objective`, `pain_points`, `interests`, `target_location`, `language`, `tone`, `preferred_cta`, `visual_style`, `primary_color`, `secondary_color`, `example_content`, `cta_links (JSONB)`, `prohibited_claims`, `forbidden_phrases`, `avoided_topics`, `industry_compliance`, `extra_ai_instructions`, `completeness_units (INT 0..14)`, `is_current (BOOL)`, `created_at` | New workspaces start blank (`completeness_units = 0`). 14 required units (3+1+2+3+5). |
| `products` | `id (UUID PK)`, `workspace_id (FK)`, `name`, `description`, `price_display`, `usp`, `promotion`, `product_url`, `is_active`, `created_at`, `updated_at` | Supports multiple editable/deletable product cards per brand. |
| `content_pillars` | `id (UUID PK)`, `workspace_id (FK)`, `name`, `description`, `weight`, `is_active` | Editable content pillars per brand. |
| `brand_assets` | `id (UUID PK)`, `workspace_id (FK)`, `asset_type (logo/product/media)`, `storage_key`, `mime_type`, `size_bytes`, `alt_text`, `rights_note`, `created_at` | Stored in Supabase Private Storage. |
| `guardrail_rules` | `id (UUID PK)`, `scope (system/workspace)`, `workspace_id (NULLABLE)`, `rule_code`, `description`, `is_locked (BOOL)` | System guardrails have `is_locked = true` and cannot be bypassed. |

### 2.3 AI Staff, Master Content & Approval (Phase 2)
| Table | Key Columns | Constraints & Notes |
|---|---|---|
| `ai_roles` | `id (UUID PK)`, `role_code (manager/copywriter/designer/reviewer/analyst/strategist)`, `model_name`, `prompt_version`, `system_prompt`, `is_enabled`, `is_locked (BOOL)`, `updated_by`, `updated_at` | `reviewer` has `is_locked = true`. |
| `ai_runs` | `id (UUID PK)`, `workspace_id (FK)`, `role_code`, `model_name`, `prompt_version`, `input_tokens`, `output_tokens`, `image_calls`, `estimated_cost_myr`, `latency_ms`, `status`, `error_code`, `created_at` | Tracks actual AI cost & latency per workspace/plan. |
| `content_plans` | `id (UUID PK)`, `workspace_id (FK)`, `week_start_date`, `objective`, `status`, `created_at` | Default 7-day plan with 14 topics. |
| `master_contents` | `id (UUID PK)`, `workspace_id (FK)`, `plan_id (NULLABLE)`, `slot_type (morning/evening/custom)`, `scheduled_date`, `pillar`, `topic`, `hook`, `media_brief`, `master_image_asset_id`, `status`, `created_at`, `updated_at` | 1 Master Content = 1 topic + 1 Master Image. |
| `image_derivatives` | `id (UUID PK)`, `workspace_id (FK)`, `master_content_id (FK)`, `aspect_ratio (1:1/4:5/9:16/16:9)`, `storage_key`, `crop_metadata (JSONB)`, `created_at` | Generated deterministically (0 AI image credits). |
| `content_revisions` | `id (UUID PK)`, `workspace_id (FK)`, `master_content_id (FK)`, `platform (threads/facebook/instagram/tiktok/telegram)`, `destination_id (NULLABLE)`, `version (INT)`, `caption`, `hashtags (TEXT[])`, `cta`, `risk_flags (JSONB)`, `factual_claims (JSONB)`, `content_hash (TEXT)`, `status (DRAFT/IN_REVIEW/APPROVED/SCHEDULED/PUBLISHING/PUBLISHED/REJECTED/BLOCKED/CANCELLED/FAILED/MISSED/MANUAL_REQUIRED/UNKNOWN_OUTCOME)`, `created_at` | Immutable once created; any edit creates a new version and invalidates prior approval. |
| `approvals` | `id (UUID PK)`, `workspace_id (FK)`, `revision_id (FK)`, `revision_hash (TEXT)`, `destination_id (FK)`, `approver_id (FK profiles)`, `decision (approved/rejected)`, `reason`, `approved_at` | Binds approval to exact `revision_hash` + `destination_id`. |

### 2.4 Social Connectors, Publishing Queue & Analytics (Phase 3 & 5)
| Table | Key Columns | Constraints & Notes |
|---|---|---|
| `social_accounts` | `id (UUID PK)`, `workspace_id (FK)`, `provider (threads/facebook_page/instagram_pro/tiktok/telegram_channel/fb_personal_manual/fb_group_manual)`, `external_account_id`, `display_name`, `owner_consent_at`, `scopes (TEXT[])`, `secret_ciphertext`, `token_expires_at`, `status (connected/expiring/revoked/disconnected)`, `timezone`, `capabilities (JSONB)`, `created_at`, `updated_at` | `UNIQUE(workspace_id, provider, external_account_id)`. Tokens encrypted server-side. |
| `publish_jobs` | `id (UUID PK)`, `workspace_id (FK)`, `revision_id (FK)`, `approval_id (FK)`, `destination_id (FK social_accounts)`, `scheduled_at_utc`, `state (queued/leased/published/failed/missed/cancelled/unknown_outcome/manual_required)`, `idempotency_key (TEXT UNIQUE)`, `attempts (INT)`, `max_attempts (INT DEFAULT 3)`, `lease_until`, `next_attempt_at`, `external_post_id`, `last_error_code`, `created_at`, `updated_at` | Indexed on `(state, next_attempt_at)`. Unique `idempotency_key` prevents duplicate publishing. |
| `metric_snapshots` | `id (UUID PK)`, `workspace_id (FK)`, `publish_job_id (FK)`, `captured_at`, `window_label (24h/7d/daily)`, `metric_name`, `metric_value (NUMERIC NULLABLE)`, `availability (available/unavailable/unsupported)` | `NULL` + `unavailable` renders as `N/A`, never zero-filled. |
| `reports` | `id (UUID PK)`, `workspace_id (FK)`, `period_type (daily/weekly/monthly)`, `period_start`, `period_end`, `payload (JSONB)`, `created_at` | Persisted before Telegram delivery. |

### 2.5 Telegram AI Marketing PA & Multi-Bot Pool (Phase 4)
| Table | Key Columns | Constraints & Notes |
|---|---|---|
| `telegram_pa_bots` | `id (UUID PK)`, `bot_code (TEXT UNIQUE)`, `username`, `token_ciphertext`, `webhook_secret_ciphertext`, `status (active/paused/draining/revoked)`, `target_capacity (INT DEFAULT 100)`, `assigned_count (INT DEFAULT 0)`, `last_heartbeat_at`, `created_at` | Admin-managed bot pool. Tokens never displayed in UI. |
| `telegram_links` | `id (UUID PK)`, `owner_id (UUID UNIQUE FK profiles)`, `active_workspace_id (UUID FK workspaces)`, `bot_id (UUID FK telegram_pa_bots)`, `telegram_user_id (TEXT)`, `telegram_chat_id (TEXT)`, `status (linked/disconnected)`, `linked_at` | Sticky 1-bot assignment per customer across brands. IDs stored as `TEXT` (64-bit safe). |
| `telegram_link_tokens` | `id (UUID PK)`, `owner_id`, `workspace_id`, `bot_id`, `token_hash (TEXT UNIQUE)`, `expires_at`, `used_at` | Single-use, 10-minute expiry, hashed server-side. |
| `telegram_updates` | `bot_id (UUID)`, `update_id (BIGINT)`, `received_at`, `PRIMARY KEY (bot_id, update_id)` | Strict webhook deduplication. |
| `pa_preferences` | `id (UUID PK)`, `workspace_id (UUID UNIQUE FK)`, `nickname`, `language`, `personality`, `greeting`, `updated_at` | Shared across web Chat PA and Telegram PA. |
| `notification_preferences` | `id (UUID PK)`, `workspace_id (UUID UNIQUE FK)`, `morning_briefing_time`, `daily_report_time`, `channels (JSONB)`, `non_critical_enabled (BOOL)` | Critical security alerts always remain visible in-app. |
| `outbox_jobs` | `id (UUID PK)`, `priority (INT 1..4)`, `job_type`, `workspace_id (NULLABLE)`, `bot_id (NULLABLE)`, `payload (JSONB)`, `state`, `attempts`, `lease_until`, `next_attempt_at`, `idempotency_key (TEXT UNIQUE)`, `created_at` | Durable queue for AI generation, PA outbound, reports, and alerts. |

### 2.6 Super Admin Operations, Support & Audit (Phase 1 & 5)
| Table | Key Columns | Constraints & Notes |
|---|---|---|
| `system_settings` | `key (TEXT PK)`, `value (JSONB)`, `updated_by`, `updated_at` | Stores `emergency_global_pause`, `maintenance_mode`, AI budget caps. |
| `admin_audit_logs` | `id (UUID PK)`, `actor_admin_id (FK admin_users)`, `request_id`, `action`, `target_type`, `target_id`, `before_state (JSONB)`, `after_state (JSONB)`, `reason (TEXT NOT NULL)`, `created_at` | Mandatory `reason`, immutable append-only audit trail. |
| `support_tickets` | `id (UUID PK)`, `ticket_code`, `owner_id`, `workspace_id`, `subject`, `priority`, `status`, `messages (JSONB)`, `created_at`, `updated_at` | Scoped support workflow. |
| `announcements` | `id (UUID PK)`, `title`, `body`, `target_plan (all/starter/business/agency)`, `is_active`, `published_at`, `created_by` | Targeted customer announcements. |

---

## 3. Row Level Security (RLS) Policy Blueprint

Every tenant-owned table enables `ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;` with zero default public access:

```sql
-- Example RLS Policy for workspace-scoped tables (e.g., brand_profile_versions, master_contents)
CREATE POLICY "Owner can view own workspace records"
ON public.master_contents
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id = master_contents.workspace_id
      AND w.owner_id = auth.uid()
  )
);

CREATE POLICY "Owner can mutate own workspace records"
ON public.master_contents
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id = master_contents.workspace_id
      AND w.owner_id = auth.uid()
      AND w.lifecycle_status = 'active'
  )
);
```

- **Super Admin Access:** Admin API routes authenticate the admin session, verify `admin_users.is_active = true` AND `aal2` (MFA), write an entry to `admin_audit_logs`, and execute scoped queries server-side.
- **Storage Bucket RLS:** Private bucket `brand-media` scoped by path prefix `{workspace_id}/...` with signed URLs for short-lived preview only.

---

## 4. Phase 1 Migration Scope
In Phase 1, we will create the foundational SQL migrations (`0001_init_core.sql` & `0002_rls_policies.sql`) covering:
- `profiles`, `admin_users`, `plan_versions`, `subscriptions`, `credit_ledger`
- `workspaces`, `brand_profile_versions`, `products`, `content_pillars`, `guardrail_rules`
- `system_settings`, `admin_audit_logs`
- Seed data for the 3 PRD V4.0 plans (`Starter RM49` [AI Manager + AI Copywriter; Master Image + deterministic resize + mandatory system compliance included], `Business RM99` [all 6 AI Staff], `Agency RM299` [all 6 AI Staff, multi-brand]) and locked system guardrails.
- Automated SQL/Jest RLS isolation test verifying Tenant A cannot `SELECT`, `INSERT`, `UPDATE`, or `DELETE` Tenant B's records.


---

## Phase 5 Incremental Schema (`0006_phase5_billing_analytics_admin.sql`)
- **`public.manual_payment_submissions`:** Unique `payment_reference`, owner-scoped insert (`status = 'pending'` only), Super Admin approval/rejection/refund workflow.
- **`public.subscription_history`:** Immutable audit history of plan activations, renewals, upgrades, downgrades, cancellations, expiries, suspensions, and extensions.
- **`public.cost_ledger`:** Admin-only tracking of AI provider invoices, infrastructure costs (RM0 dev), and payment processing fees for contribution margin calculation.
- **`storage.buckets` (`payment-receipts`):** Private bucket restricted to owner folder and verified Super Admin read access.
- **`public.grant_monthly_credits_atomic(...)`:** Row-locked (`FOR UPDATE`) idempotent monthly credit allocation preventing duplicate grants and preserving existing customer balances.


---

## Phase 6 Security & Scaling Migration (`0007_phase6_security_reliability.sql`)
- **Function Hardening:** Pinned `search_path = public, pg_temp` on all `SECURITY DEFINER` functions; revoked `PUBLIC`/`anon`/`authenticated` execute on privileged internal RPCs; added cross-tenant caller guard in `reserve_credit_atomic`, `refund_credit_atomic`, and `grant_monthly_credits_atomic`.
- **`public.auth_rate_limits`:** Persistent distributed login rate-limiting table (RLS admin-only).
- **`public.recover_expired_publish_leases()`:** Atomic `FOR UPDATE SKIP LOCKED` recovery of expired publish job leases.
- **Peak-Load Indexes:** 7 partial/composite indexes across `publish_jobs`, `manual_payment_submissions`, `support_tickets`, `metric_snapshots`, `ai_runs`, and `telegram_outbound_queue`.
