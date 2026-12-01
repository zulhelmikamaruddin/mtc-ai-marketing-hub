# MTC AI Marketing Hub — Billing & Manual Payment Setup Guide

**Target Development Infrastructure Cost:** RM0/month  
**Active Billing Mode:** `manual_only` (Zero Gateway Subscription Cost)

---

## 1. Aliran Pembayaran Manual (Aktif Sekarang — RM0)

1. **Super Admin Tetapkan Arahan Pembayaran:**
   - Masuk ke Konsol Super Admin -> `Revenue & Billing` (atau `POST /api/admin/billing` dengan `action: "update_payment_instructions"`).
   - Masukkan nama bank, nama akaun, nombor akaun rasmi, dan arahan Bahasa Melayu (disimpan dalam `system_settings.manual_payment_instructions`).
2. **Pelanggan Pilih Pelan & Hantar Rujukan:**
   - Pelanggan memilih pelan (`Starter RM49`, `Business RM99`, atau `Agency RM299`) di Customer App -> `More` -> `Account & Plan`.
   - Pelanggan membuat pindahan bank/DuitNow QR dan menghantar **nombor rujukan transaksi unik** (serta resit pilihan ke bucket peribadi `payment-receipts`).
   - Sistem **TIDAK PERNAH** mengaktifkan langganan secara automatik semasa muat naik; rekod sentiasa disimpan sebagai `status = 'pending'`.
   - Sistem menyekat nombor rujukan pendua (`UNIQUE (payment_reference)`) serta sebarang nombor kad bank/CVV/PIN.
3. **Pengesahan Super Admin:**
   - Super Admin menyemak bayaran di `Revenue & Billing` dan menekan **Sahkan** (`approve_payment`) atau **Tolak** (`reject_payment`).
   - Apabila disahkan:
     - Langganan diaktifkan selama 30 hari (`status = 'active'`).
     - RPC `grant_monthly_credits_atomic()` memperuntukkan kredit bulanan secara idempoten (tidak pernah menindih baki sedia ada atau menggandakan peruntukan).
     - Rekod dimasukkan ke `subscription_history`, `billing_events`, dan `admin_audit_logs`.

---

## 2. Gateway Pembayaran Masa Hadapan (Tidak Aktif Tanpa Kelulusan Pemilik)

Adapter modular telah disediakan dalam `src/lib/billing/subscriptions.ts` untuk:
- **Billplz / ToyyibPay / CHIP** (FPX Malaysia, caj per transaksi sahaja apabila komersial)
- **Stripe** (Kad & langganan berulang automatik)

Semua gateway berbayar disekat secara lalai melainkan pemboleh ubah persekitaran `ALLOW_LIVE_PAYMENT_GATEWAY=true` diaktifkan secara eksplisit oleh pemilik.

---

## 3. Had Komersial & Kos Infrastruktur Masa Hadapan (Fasa 7 / Pelancaran)

- **Pembangunan / Staging (Sekarang):** Supabase Free (RM0) + Vercel Hobby/Free (RM0, bukan komersial) + Manual Billing (RM0) = **RM0/bulan**.
- **Pelancaran Komersial (Fasa 7):**
  - Vercel Hobby tidak dibenarkan untuk trafik komersial berbayar; naik taraf ke **Vercel Pro (~USD20/bln)** atau host alternatif apabila bersedia menjana hasil.
  - Supabase Pro (~USD25/bln) disyorkan apabila pelanggan aktif melebihi had DB/Storage percuma.
  - Railway kekal sebagai opsyen fallback sahaja jika beban kerja latar memerlukan worker berterusan.
