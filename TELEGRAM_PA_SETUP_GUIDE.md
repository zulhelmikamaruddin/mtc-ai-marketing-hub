# MTC AI Marketing Hub — Telegram AI Marketing PA Setup Guide

**Purpose:** Step-by-step owner instructions to create official shared Telegram PA bots via `@BotFather`, register them in the Super Admin Bot Pool, and configure event-driven webhooks at **RM0/month**.

---

## 1. Strict Separation Rule
- **Telegram AI Marketing PA Bot (`@MTCAIMarketingPABot`, `@MTCAIMarketingPA2Bot`, etc.):** Shared official private 1-on-1 assistant bots managed by Super Admin. Customers NEVER need to create a BotFather bot for their PA.
- **Telegram Channel Publishing Bot (Phase 3):** Completely separate bot credentials used ONLY for posting to public customer Telegram Channels.

---

## 2. Create Your First Official PA Bot (`@BotFather`)
1. Open Telegram and message **`@BotFather`**.
2. Send `/newbot` and follow the prompts:
   - Display Name: `MTC AI Marketing PA`
   - Username: e.g. `MTCAIMarketingPABot` (must end with `Bot`)
3. Copy the Bot Token provided by `@BotFather`. **NEVER commit this token to Git or expose it to frontend code.**
4. Optional recommended `/setcommands` in `@BotFather`:
   ```text
   menu - Papar menu arahan percuma
   today - Ringkasan kandungan & kelulusan hari ini
   schedule - Semak jadual penerbitan (09:00 & 20:00 MYT)
   status - Status automasi workspace
   usage - Semak baki kuota & AI Chat Credits
   report - Ringkasan prestasi terkini
   brand - Semak jenama aktif
   pause - Jeda automasi workspace
   resume - Sambung automasi workspace
   ```

---

## 3. Register Bot in Super Admin Bot Pool
1. Log in to **Super Admin PWA** (`/admin/login` → `/admin`).
2. Register the bot via `POST /api/admin/telegram` (`action: "register_bot"`) or the Super Admin Telegram module:
   - `botCode`: `BOT-01`
   - `username`: `@MTCAIMarketingPABot`
   - `botToken`: *(paste token — encrypted immediately via AES-256-GCM at rest)*
   - `targetCapacity`: `100` *(default internal operational target — NOT a Telegram API limit)*
3. The server automatically generates a per-bot `webhook_secret_ciphertext`.

---

## 4. Register Event-Driven Webhook (Zero Continuous Workers)
Once your Next.js app is deployed on Vercel (`https://YOUR_VERCEL_DOMAIN`), register the Telegram webhook for each bot (`<BOT_UUID>` from `telegram_pa_bots.id`):

```bash
curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://YOUR_VERCEL_DOMAIN/api/webhooks/telegram/<BOT_UUID>",
    "secret_token": "<WEBHOOK_SECRET>",
    "allowed_updates": ["message", "callback_query"]
  }'
```

- Every incoming webhook request is verified against `X-Telegram-Bot-Api-Secret-Token`, deduplicated via `(bot_id, update_id)`, restricted to `chat.type === "private"`, and rate-limited per-bot and per-user.
- To enable live outbound Telegram replies after testing, set `LIVE_TELEGRAM_PA_ENABLED=true` in Vercel Environment Variables. Until then, outbound calls stay safely in `mock_adapter` mode.

---

## 5. Scaling the Bot Pool (100 Customers / Bot Default)
- When `BOT-01` approaches `100` assigned customers, create `BOT-02` (`@MTCAIMarketingPA2Bot`) via `@BotFather` and register it in Super Admin.
- `allocate_telegram_pa_bot()` automatically assigns new customers to the healthiest active bot with the lowest load.
- Lowering capacity **never disconnects** existing customers. Reassigning a customer sets `relink_required = TRUE` so the customer authenticates via a fresh 10-minute deep link and taps **Start** on the new bot.
