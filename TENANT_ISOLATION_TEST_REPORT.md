# MTC AI Marketing Hub — Tenant Isolation Test Report

**Audit Date:** 2 December 2026  
**Overall Gate Status:** **PARTIAL — PENDING AUTHENTICATED 2-CUSTOMER EXECUTION BY OWNER**

> **Honesty Rule:** Anonymous REST verification passed (`0` leaks), and RLS/RPC hardening (`0007_phase6_security_reliability.sql`) is written, **but the mandatory authenticated 2-customer gate is NOT marked as passed** until executed with two real registered test accounts in Supabase Auth.

---

## 1. Completed Checks (Actual Results)
- **Anonymous REST Probe (Live Supabase `mtcaimarketing`):**
  - Phase 1–3 core tables (12 tables): `0` rows returned (`200 OK`).
  - Phase 4–5 tables (`telegram_outbound_queue`, `telegram_bot_error_logs`, `telegram_links`, `telegram_link_tokens`, `telegram_pa_bots`, `support_tickets`, `subscriptions`, `billing_events`, `metric_snapshots`, `manual_payment_submissions`, `subscription_history`, `cost_ledger`): `0` rows returned (`200 OK`).
- **RPC Hardening Audit:**
  - Discovered and fixed missing `SET search_path` and `PUBLIC` execute grants on `SECURITY DEFINER` RPCs in `0007_phase6_security_reliability.sql`.

---

## 2. Exact Owner Instructions to Close the Mandatory 2-Customer Authenticated Gate

1. **Jalankan Migrasi Fasa 6 di Supabase SQL Editor:**
   - Salin dan jalankan `supabase/migrations/0007_phase6_security_reliability.sql`.
2. **Cipta 2 Akaun Pelanggan Ujian di Supabase Dashboard:**
   - Pergi ke **Supabase Dashboard -> Authentication -> Users -> Add user -> Create new user** (tandakan *Auto Confirm User*):
     - Pelanggan A: cth. `test-customer-a@mtc.local` + kata laluan kuat
     - Pelanggan B: cth. `test-customer-b@mtc.local` + kata laluan kuat
3. **Jalankan Skrip Pengesahan Rasmi dalam PowerShell:**
   ```powershell
   Set-Location "C:\Users\suhai\.gemini\antigravity\scratch\mtc-ai-marketing-hub"
   $env:TEST_CUSTOMER_A_EMAIL="test-customer-a@mtc.local"
   $env:TEST_CUSTOMER_A_PASSWORD="PasswordA123!"
   $env:TEST_CUSTOMER_B_EMAIL="test-customer-b@mtc.local"
   $env:TEST_CUSTOMER_B_PASSWORD="PasswordB123!"
   node scripts/verify-tenant-isolation.mjs
   ```
4. **Kriteria Lulus:** Output mesti memaparkan `RESULT: ALL_CHECKS_PASSED` (0 kebocoran merentas semua 17 jadual tenant, semua RPC dalaman disekat, dan cubaan debit kredit silang tenant disekat).
