# MTC AI Marketing Hub — Performance & Scaling Report

**Date:** 2 December 2026  
**Benchmark Script:** `scripts/load-simulation.mjs` (Isolated local Node.js v24.19.0, mock providers only — **zero paid AI calls, zero live social posts, zero load on Supabase Free**).

---

## 1. Actual Measured Local Simulation Results (CPU & Domain Logic)

| Customer Tier | Atomic Credit Ops | Measured Ledger Time | Peak Slot Jobs (09:00 MYT, 3 dest/cust) | Measured Queue Eval Time | Telegram PA Bots Needed (100/bot) | Measured Bot Alloc Time |
|---:|---:|---:|---:|---:|---:|---:|
| **10** | 30 | 1.23 ms | 30 | 0.81 ms | 1 | 0.08 ms |
| **50** | 150 | 0.28 ms | 150 | 0.61 ms | 1 | 0.01 ms |
| **100** | 300 | 0.51 ms | 300 | 1.98 ms | 1 | 0.02 ms |
| **500** | 1,500 | 2.72 ms | 1,500 | 6.00 ms | 5 | 0.53 ms |
| **1,000** | 3,000 | 5.46 ms | 3,000 | 13.45 ms | 10 | 0.92 ms |

*Note: Measured times above reflect pure local domain logic only and do NOT include network latency, PostgreSQL disk I/O, or external social API response times.*

---

## 2. Theoretical Infrastructure Capacity & Free-Tier Bottleneck Analysis

Assumption per active Starter customer: 60 Master Images/month (~250 KB WebP) + 4 resized derivatives (~120 KB each) ≈ **43.8 MB/customer/month**.

| Customer Tier | Est. Monthly Storage | Fits Supabase Free (1 GB Storage / 500 MB DB)? | Peak 09:00 MYT Dispatch Strategy | Recommended Infrastructure Tier |
|---:|---:|---|---|---|
| **10** | ~438 MB/mo | **YES** (with 30-day retention cleanup) | 1 Edge Function batch (30 jobs) | **Supabase Free + Vercel Free (Dev/Beta)** |
| **50** | ~2.19 GB/mo | **NO** (exceeds 1 GB Storage) | 3 batched Edge Function ticks (50 jobs/tick) | **Supabase Pro (100 GB Storage) + Vercel Pro** |
| **100** | ~4.38 GB/mo | **NO** | 6 batched ticks + `SKIP LOCKED` | **Supabase Pro + Vercel Pro** |
| **500** | ~21.9 GB/mo | **NO** | Sharded Cron / optional Railway worker | **Supabase Pro + Cloudflare R2 + Vercel Pro + Optional Railway** |
| **1,000** | ~43.8 GB/mo | **NO** | Dedicated queue worker (Railway) + 10 PA bots | **Supabase Pro/Team + R2 + Dedicated Worker** |

---

## 3. Free-Tier Optimizations Applied in Phase 6
- Added 7 partial/composite PostgreSQL indexes in `0007_phase6_security_reliability.sql` (`publish_jobs` queued/leased partial indexes, `manual_payment_submissions` pending partial index, `telegram_outbound_queue` queued partial index, `support_tickets`, `metric_snapshots`, `ai_runs`).
- Event-driven Supabase Cron + Edge Functions (`dispatch-due-posts`) avoid continuous worker polling costs.
- Deterministic resizing (`1:1`, `4:5`, `9:16`, `16:9`) eliminates 75% of AI image generation calls.
