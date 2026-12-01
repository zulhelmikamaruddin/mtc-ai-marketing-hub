# MTC AI Marketing Hub — Panduan Deployment & Pelancaran (Fasa 7)

Panduan langkah demi langkah untuk melancarkan MTC AI Marketing Hub ke **Vercel (Singapura `sin1`)** dan **Supabase (`mtcaimarketing`)** secara berperingkat dan selamat.

---

## Langkah 1 — Semak Migrasi Supabase (Sudah Aktif)
Pastikan kesemua migrasi berikut telah dijalankan di Supabase SQL Editor (semua sudah disahkan selesai):
1. `supabase/FULL_SCHEMA_ALL_PHASES.sql`
2. `supabase/migrations/0003_phase2_functions.sql`
3. `supabase/migrations/0004_phase3_publishing.sql`
4. `supabase/migrations/0005_phase4_telegram_pa.sql`
5. `supabase/migrations/0006_phase5_billing_analytics_admin.sql`
6. `supabase/migrations/0007_phase6_security_reliability.sql`

---

## Langkah 2 — Deploy ke Vercel (Staging / Beta)
1. Muat naik folder projek `mtc-ai-marketing-hub` ke repositori **GitHub (Private)**.
2. Di **Vercel Dashboard** -> **Add New Project** -> pilih repositori GitHub tersebut (fail `vercel.json` sudah menetapkan rantau `sin1` Singapura secara automatik).
3. Masukkan **Environment Variables** berikut dalam Vercel (jangan sesekali dedahkan kunci rahsia dengan awalan `NEXT_PUBLIC_`):
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://rfmlxkkclestdklslelu.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = *(kunci publishable/anon Supabase)*
   - `SUPABASE_SERVICE_ROLE_KEY` = *(kunci service_role dari Supabase Settings -> API)*
   - `ENCRYPTION_KEY` = *(jana 64 aksara hex rawak: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`; simpan salinan selamat di password manager!)*
   - `CRON_SECRET` = *(jana 32 aksara rawak)*
   - `NEXT_PUBLIC_APP_URL` = `https://<domain-anda>.vercel.app`
   - *(Pilihan — kekal selamat RM0)* `GEMINI_API_KEY` = *(hanya apabila sedia untuk teks free-tier; `ALLOW_PAID_AI_PROVIDERS` kekal `false`)*
4. Klik **Deploy**.

---

## Langkah 3 — Jalankan Ujian Pengesahan Automatik
Selepas deployment Vercel siap, jalankan dua skrip pengesahan rasmi dari komputer anda:
```powershell
Set-Location "C:\Users\suhai\.gemini\antigravity\scratch\mtc-ai-marketing-hub"

# 1. Smoke test semua route awam, PDPA, Meta Data Deletion & sekatan Super Admin 401
node scripts/verify-deployment.mjs https://<domain-anda>.vercel.app

# 2. Pengesahan pengasingan tenant bertauliah (2 akaun pelanggan ujian di Supabase Auth)
$env:TEST_CUSTOMER_A_EMAIL="test-customer-a@mtc.local"
$env:TEST_CUSTOMER_A_PASSWORD="PasswordA123!"
$env:TEST_CUSTOMER_B_EMAIL="test-customer-b@mtc.local"
$env:TEST_CUSTOMER_B_PASSWORD="PasswordB123!"
node scripts/verify-tenant-isolation.mjs
```

---

## Langkah 4 — Pautan Rasmi untuk Semakan Aplikasi Meta & TikTok
Gunakan URL produksi/staging berikut semasa mengisi borang **Meta App Review** (Facebook Page, Instagram Pro, Threads) dan **TikTok Developer Portal**:
- **Privacy Policy URL:** `https://<domain-anda>/privacy`
- **Terms of Service URL:** `https://<domain-anda>/terms`
- **User Data Deletion Instructions URL:** `https://<domain-anda>/data-deletion`
- **Meta Data Deletion Callback URL:** `https://<domain-anda>/api/compliance/meta-data-deletion`

---

## Langkah 5 — Pengaktifan Komersial (Hanya Apabila Sedia)
1. Naik taraf **Vercel Pro** & **Supabase Pro** (sandaran harian automatik + 100 GB storan) sebelum menerima pelanggan berbayar komersial.
2. Deploy Edge Function `supabase/functions/dispatch-due-posts/index.ts` dan aktifkan jadual dalam `supabase/cron/0008_phase7_cron_schedules.sql`.
3. Tetapkan maklumat akaun bank / DuitNow QR rasmi di Super Admin Console -> `Revenue & Billing`.
