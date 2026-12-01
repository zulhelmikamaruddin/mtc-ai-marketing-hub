# MTC AI Marketing Hub

Multi-tenant SaaS platform for AI-powered social media marketing automation (Customer Mobile-First PWA + Super Admin Mobile-First PWA).

## Technology Stack (Confirmed)
- **Frontend & API Gateway:** Next.js (App Router), TypeScript, Tailwind CSS — hosted on **Vercel**
- **Database, Auth, RLS & Storage:** **Supabase** (PostgreSQL + Row Level Security + Auth + MFA + Private Storage)
- **Durable Background Workers (Phase 3+):** **Railway** *(planned; NOT provisioned or activated in Phase 1)*

## Local Setup (Phase 1 Staging)
1. Copy `.env.example` to `.env.local` and fill in your **Staging** Supabase credentials (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
2. Apply Supabase SQL migrations in order:
   - `supabase/migrations/0001_core_tables.sql`
   - `supabase/migrations/0002_rls_policies.sql`
   - `supabase/seed.sql`
3. Install & run locally:
   ```bash
   npm install
   npm run dev
   ```
4. Routes:
   - Customer Mobile PWA: `http://localhost:3000/`
   - Customer Login / Register: `http://localhost:3000/login`, `http://localhost:3000/register`
   - Super Admin Mobile PWA: `http://localhost:3000/admin`
   - Super Admin Login / MFA: `http://localhost:3000/admin/login`, `http://localhost:3000/admin/mfa`
   - Health & Entitlements API: `/api/health`, `/api/entitlements`

## Verification Commands
```bash
npm run typecheck
npm test
npm run build
```

## Rollback Notes
- Database migrations are additive and versioned under `supabase/migrations/`. Always run against a Staging Supabase project first before promoting to Production.
- Live social publishing, AI billing, and Railway workers are **disabled** in Phase 1.
