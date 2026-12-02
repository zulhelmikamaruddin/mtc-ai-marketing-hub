# MTC AI Marketing Hub — Remaining External Mock Adapters (Phase 6.1)

Per Phase 6.1 rules, **ALL internal data** (customers, workspaces, Brand Intelligence, subscriptions, credit ledger, approvals, publishing jobs, support tickets, announcements, audit logs, system health) now reads and writes **100% real Supabase records** with zero prototype fallback.

Only the following **6 external third-party integrations** intentionally remain on clearly labelled `mock_adapter` / `manual_only` mode until explicit Owner activation (maintaining **RM0/month**):

| External Integration | Current Mode | Controlling Env Flag | Labelled in UI / DB? | Activation Requirement |
|---|---|---|---|---|
| **1. Gemini AI Text** | `mock_adapter` (or free-tier `gemini-2.0-flash` if key set) | `GEMINI_API_KEY` | Yes (`generation_source`) | Owner adds verified free-tier key |
| **2. AI Image Generation** | `mock_adapter` (deterministic safe-zone resize = 0 extra credits) | `ALLOW_PAID_AI_PROVIDERS` & `ALLOW_PAID_IMAGE_AI` | Yes (`cost_basis = 'mock_zero'`) | Explicit Owner approval |
| **3. Meta APIs (FB Page, IG Pro, Threads)** | `mock_adapter` | OAuth App Credentials | Yes (`adapter_mode = 'mock_adapter'`) | Meta App Review + OAuth keys |
| **4. TikTok Business API** | `mock_adapter` | TikTok App Credentials | Yes (`Menunggu Semakan`) | TikTok Developer Review |
| **5. Telegram Outbound PA API** | `mock_adapter` | `LIVE_TELEGRAM_PA_ENABLED` | Yes (`mock_adapter`) | `@BotFather` token registered in Super Admin |
| **6. External Payment Gateway** | `manual_only` (RM0) | `ALLOW_LIVE_PAYMENT_GATEWAY` | Yes (`manual_only`) | Owner selects Stripe/Billplz/ToyyibPay/CHIP |
