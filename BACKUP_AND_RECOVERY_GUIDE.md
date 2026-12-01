# MTC AI Marketing Hub — Backup & Disaster Recovery Guide

**Current Database Tier:** Supabase Free (`mtcaimarketing`)

> **Important Free-Tier Honesty Notice:** Supabase Free does **NOT** include automated daily backups or Point-in-Time Recovery (PITR). Automated daily backups and PITR require upgrading to **Supabase Pro (USD 25/month)** before commercial launch in Phase 7.

---

## 1. Database Backup Procedure (Manual on Free Tier)
Run weekly (and before every SQL migration) using Supabase CLI or `pg_dump` via the direct/pooler PostgreSQL connection string:
```bash
# Schema + data logical backup (store encrypted offline, NEVER commit to Git)
pg_dump --no-owner --no-privileges --format=custom "$SUPABASE_DB_URL" > mtc_backup_$(date +%Y%m%d).dump
```
- **Restore Procedure:**
  ```bash
  pg_restore --no-owner --no-privileges --clean --if-exists -d "$TARGET_DB_URL" mtc_backup_YYYYMMDD.dump
  ```
- Always test restoration into a fresh staging Supabase project before trusting a backup.

## 2. Migration Rollback Plan
- All migrations (`0003`–`0007`) are strictly additive (no `DROP TABLE` or destructive `TRUNCATE`).
- If a newly added function or index causes regressions, roll back only the specific function (`CREATE OR REPLACE FUNCTION`) or drop only the newly added index (`DROP INDEX IF EXISTS`) — **never reset or wipe existing customer data**.

## 3. Private Storage Recovery (`brand-media` & `payment-receipts`)
- Both buckets are private (`public = false`) with owner/admin RLS.
- Periodic mirror backup of `payment-receipts` (financial compliance) to encrypted offline storage is recommended prior to Supabase Pro upgrade.

## 4. Encryption Key (`ENCRYPTION_KEY`) Rotation & Recovery
- `ENCRYPTION_KEY` (32-byte AES-256-GCM key) encrypts `social_accounts.secret_ciphertext` and `telegram_pa_bots.token_ciphertext`.
- Store a sealed copy of `ENCRYPTION_KEY` in the Owner's password manager. **Losing `ENCRYPTION_KEY` makes stored OAuth/bot tokens unrecoverable** (customers would need to reconnect social accounts and Super Admin would re-enter bot tokens).
- Rotation procedure: introduce `ENCRYPTION_KEY_NEXT`, re-encrypt rows in a server-side batch script, then swap `ENCRYPTION_KEY`.

## 5. Emergency Shutdown & Incident Response
1. **Immediate Publishing Halt:** Toggle **Global Emergency Pause** in Super Admin Console (or `UPDATE system_settings SET value = '{"enabled": true, "reason": "Incident"}' WHERE key = 'emergency_global_pause'`). This immediately stops `claim_due_publish_jobs` from leasing new jobs.
2. **Immediate Paid AI Halt:** Set `PAID_AI_KILL_SWITCH=true` in Vercel Environment Variables and redeploy.
3. **Maintenance Mode:** Toggle Maintenance Mode in Super Admin -> `Security & System Settings` and publish a Maintenance Announcement.
4. **Incident Logging:** Record root cause, timeline, and resolution in `public.incidents` and `public.admin_audit_logs`.
