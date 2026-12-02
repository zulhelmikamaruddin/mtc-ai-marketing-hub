# MTC AI Marketing Hub — Real Data Integration Matrix (Phase 6.1)

**Status:** All internal prototype data removed from `customerData.ts`, `CustomerApp.tsx`, `adminData.ts`, and `SuperAdminApp.tsx`.

---

## 1. Customer PWA Integration Matrix

| Screen / Module | API Route(s) | Supabase Table(s) | Empty DB Behavior | API Failure Behavior |
|---|---|---|---|---|
| **Home / Dashboard** | `/api/brand-profile`, `/api/billing/subscription`, `/api/social-accounts`, `/api/approvals`, `/api/publishing/jobs` | `brand_profile_versions`, `subscriptions`, `credit_ledger`, `social_accounts`, `master_contents`, `publish_jobs` | Blank brand (`0/14`), `0` socials, `0` pending, `0` jobs | Visible error banner + `Cuba Semula` button |
| **Brand Intelligence** | `GET/PUT /api/brand-profile` | `brand_profile_versions`, `products`, `content_pillars` | Starts empty `0/14 (0%)` | Visible error toast + retry |
| **Content Studio** | `POST /api/content/generate`, `GET /api/approvals` | `master_contents`, `content_revisions`, `brand_assets`, `credit_ledger` | Empty list (`0` items) | Visible error toast |
| **Approval Center** | `GET/POST/PATCH /api/approvals` | `approvals`, `content_revisions`, `master_contents` | Empty state | Visible error toast (never fakes approval) |
| **Publishing Manager & Calendar** | `GET/POST /api/publishing/jobs` | `publish_jobs` | Empty list (`[]`) | Visible error banner |
| **Social Media Accounts** | `GET/POST/PATCH /api/social-accounts` | `social_accounts` | `0` connected accounts | Visible error banner |
| **Analytics Tab** | `GET /api/analytics/marketing` | `metric_snapshots`, `publish_jobs` | Strict `N/A` + `0 / 0` posts | Visible error banner |
| **AI Marketing PA** | `GET/POST/PATCH/DELETE /api/telegram/link` | `telegram_links`, `telegram_link_tokens`, `pa_preferences` | `telegramConnected = false` | Visible error toast |
| **Account, Plan & Credits** | `GET/POST /api/billing/subscription` | `subscriptions`, `credit_ledger`, `manual_payment_submissions`, `system_settings` | Actual plan + `0` credits / `0` payments | Visible error banner |
| **Support & Announcements** | `GET/POST/PATCH /api/support` | `support_tickets`, `announcements`, `notification_preferences` | Empty list (`[]`) | Visible error toast |

---

## 2. Super Admin PWA (All 13 Modules) Integration Matrix

| # | Module | API Route(s) | Supabase Table(s) | Empty DB Behavior |
|---|---|---|---|---|
| 1 | **Dashboard** | `/api/admin/customers`, `/api/admin/billing`, `/api/admin/publishing`, `/api/admin/health` | `profiles`, `subscriptions`, `workspaces`, `manual_payment_submissions` | Real counts (`0` when empty; zero demo rows) |
| 2 | **Customer Management** | `GET/POST /api/admin/customers` | `profiles`, `subscriptions`, `credit_ledger`, `admin_audit_logs` | Empty list (`[]`) |
| 3 | **Workspace Management** | `GET/POST /api/admin/customers` | `workspaces`, `brand_profile_versions`, `social_accounts`, `publish_jobs` | Empty list (`[]`) |
| 4 | **Reports & Analytics** | `/api/admin/billing`, `/api/admin/operations`, `/api/admin/customers` | `subscriptions`, `manual_payment_submissions`, `ai_runs`, `cost_ledger` | `RM 0` / `N/A` |
| 5 | **Subscription & Plans** | `GET/POST /api/admin/customers` | `plan_versions` | Official active versions from DB |
| 6 | **Revenue & Billing** | `GET/POST /api/admin/billing` | `manual_payment_submissions`, `billing_events`, `system_settings` | Empty state (no fake `INV-9401`) |
| 7 | **AI Usage & Cost** | `GET/POST /api/admin/operations` | `ai_runs`, `cost_ledger`, `system_settings` | `0` requests / `N/A` actual invoice |
| 8 | **AI Staff Management** | `GET/POST /api/admin/operations` | `ai_roles` | Live `ai_roles` rows from DB |
| 9 | **Social API Management** | `GET /api/admin/publishing` | `social_accounts`, `social_api_error_logs` | `0` accounts per provider |
| 10 | **Automation & System Health** | `GET /api/admin/health` | `system_settings`, `publish_jobs`, `incidents` | Real DB latency + `N/A` for unavailable |
| 11 | **Telegram AI Marketing PA** | `GET/POST /api/admin/telegram` | `telegram_pa_bots`, `telegram_outbound_queue` | Empty state (no fake `BOT-01`) |
| 12 | **Support & Announcements** | `GET/POST /api/admin/support` | `support_tickets`, `announcements` | Empty state (no fake `TKT-304`/`ANN-12`) |
| 13 | **Security & System Settings** | `GET/POST /api/admin/operations` | `system_settings`, `admin_audit_logs` | Real DB audit logs; MFA marked optional |
