# MTC AI Marketing Hub — Phase 1 Implementation Checklist

**Phase 1 Goal:** Foundation, Mobile-First PWA Shells (Customer + Super Admin), Authentication/MFA, Database Schema, Multi-Tenant RLS, and Server-Side Entitlements.  
**Strict Rule:** Staging/Development only. No live social media API writes, no live AI billing, no production deployment.

---

## 1. Pre-Implementation Prerequisites (Owner Sign-Off & Inputs)
- [x] Owner approves Project Audit & Architecture Plan.
- [x] Owner provides **Customer App prototype source code (V2.2)** and confirms Starter/Business/Agency AI Staff mapping + Vercel/Supabase/Railway architecture.
- [ ] Owner sets `C:\Users\suhai\.gemini\antigravity\scratch\mtc-ai-marketing-hub` as the active workspace (recommended).
- [ ] Staging Supabase project created (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` configured in `.env.local` only).

---

## 2. Project Scaffolding & Design System
- [x] Initialize Next.js (App Router) + TypeScript + Tailwind CSS + Zod.
- [x] Create `.env.example` with placeholder keys only (`.env.local` in `.gitignore`).
- [x] Extract approved MTC design tokens into `src/app/globals.css` (`#04060A`, `#080B12`, `#0B1020`, `#141B2D`, `#00EFA5`, `#36E6B2`, `#8B5CF6`, `#22D3EE`, `#F59E0B`, `#FF426C`, plus `.grid-4` fix).
- [x] Configure Mobile-First PWA setup (`public/manifest.webmanifest`, `public/icon.svg`, `viewport-fit=cover`, safe-area-inset padding).
- [x] Build shared UI primitives (`AppShell`, `Icons`, `LoadingSkeleton`, `EmptyState`, `ErrorState`).

---

## 3. Database Schema, RLS & Entitlements (Supabase)
- [x] Write Migration `supabase/migrations/0001_core_tables.sql`.
- [x] Write Migration `supabase/migrations/0002_rls_policies.sql` (RLS enabled on all 12 core tables + `aal2` MFA Super Admin helper).
- [x] Seed `plan_versions` (`Starter RM49`, `Business RM99`, `Agency RM299`) and locked system guardrails in `supabase/seed.sql`.
- [x] Implement server-side entitlement helper (`src/lib/entitlements/plans.ts`).

---

## 4. Authentication & Privileged Admin Security
- [x] Implement Customer Auth routes (`/login`, `/register`) with Supabase Auth client.
- [x] Implement separate Super Admin Auth (`/admin/login`) & MFA verification (`/admin/mfa`, `aal2`).
- [x] Implement `src/middleware.ts` guarding Customer and Super Admin routes.
- [x] Isolate `SUPABASE_SERVICE_ROLE_KEY` strictly in server-only `src/lib/supabase/admin.ts`.

---

## 5. Customer Mobile PWA Shell Migration
- [x] Implement 5-tab fixed bottom navigation: `Home`, `Content`, `Publish`, `Analytics`, `More`.
- [x] Port all Customer V2.2 screens & all 9 `More` sub-pages (`Profil & Bisnes`, `AI Staff Management`, `AI Automation Settings`, `Social Media Accounts`, `AI Marketing PA`, `Usage & Quota`, `Account & Plan`, `Notification Settings`, `Help & Tentang MTC`) — **no Team & Access**, **no production demo reset**.

---

## 6. Super Admin Mobile PWA Shell Migration (Fixing Prototype Discrepancies)
- [x] Implement 5-tab fixed bottom navigation: `Dashboard`, `Pelanggan`, `Workspace`, `Laporan`, `Lainnya`.
- [x] Port all 13 Super Admin modules with PRD V4.0 fixes (accurate Total vs Active workspace counts, clear Emergency Pause toggle + separate Railway Fasa 3 status, `.grid-4`, `ARR = 12 × MRR`, non-negative credit deduction guard, removed fake `SYS OK 100%` / `Phase 2B` / `COMPLETE`).

---

## 7. Phase 1 Testing, Documentation & Gate Verification
- [x] Automated unit & RLS static tests (`tests/phase1.test.ts` — 5/5 passing).
- [x] TypeScript `tsc --noEmit` & Next.js `npm run build` verification.
- [x] Update `README.md` and `PROJECT_STATUS.md`.
- [ ] Apply SQL migrations to Staging Supabase & deploy Staging preview on Vercel (awaiting Staging credentials & Owner sign-off).
