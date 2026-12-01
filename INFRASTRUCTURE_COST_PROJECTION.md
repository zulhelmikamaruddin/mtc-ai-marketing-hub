# MTC AI Marketing Hub — Infrastructure Cost Projection

**Actual Current Development Cost:** **RM 0.00 / month**

---

## 1. Actual vs Projected Monthly Infrastructure Costs

| Customer Scale | Hosting (Frontend/API) | Database, Auth, Storage & Cron | AI Text & Image (Estimated) | Payment Gateway | Est. Monthly Infra + AI Cost (MYR) | Est. Gross Revenue (Mix of RM49/RM99/RM299) |
|---|---|---|---|---|---|---|
| **Dev / Staging (Now)** | Vercel Free (RM0, non-commercial) | Supabase Free (RM0) | Gemini Free Tier / Mock (RM0) | Manual Only (RM0) | **RM 0 / bln (ACTUAL)** | RM 0 |
| **10 Customers (Beta)** | Vercel Pro (~RM90) | Supabase Free/Pro (~RM0–RM110) | ~RM30–RM80 (est.) | Manual (RM0) | ~RM120 – RM280 | ~RM740 – RM1,200 |
| **50 Customers** | Vercel Pro (~RM90) | Supabase Pro (~RM110) | ~RM150 – RM350 (est.) | Manual / FPX ~RM1/tx | ~RM400 – RM600 | ~RM3,700 – RM5,500 |
| **100 Customers** | Vercel Pro (~RM90) | Supabase Pro (~RM110) | ~RM300 – RM700 (est.) | FPX ~RM100 | ~RM600 – RM1,000 | ~RM7,500 – RM11,000 |
| **500 Customers** | Vercel Pro (~RM90–RM180) | Supabase Pro + R2 (~RM180) | ~RM1,500 – RM3,200 (est.) | FPX ~RM500 | ~RM2,270 – RM4,060 | ~RM37,500+ |
| **1,000 Customers** | Vercel Pro + Optional Railway (~RM250) | Supabase Pro/Team + R2 (~RM450) | ~RM3,000 – RM6,500 (est.) | FPX ~RM1,000 | ~RM4,700 – RM8,200 | ~RM75,000+ |

*Note: All post-dev figures are planning estimates using ~USD 1 = RM 4.45. Actual AI provider costs must be benchmarked and tracked in `ai_runs.actual_cost_myr` and `cost_ledger` before activating paid tiers.*

---

## 2. Commercial Hosting Restrictions
- **Vercel Free (Hobby):** Strictly limited to personal, non-commercial development & staging. Must upgrade to **Vercel Pro** (or self-hosted commercial alternative) prior to paid customer onboarding.
- **Supabase Free:** 500 MB DB, 1 GB Storage, 5 GB egress, no automated daily backups, project pauses after 7 days of inactivity. Must upgrade to **Supabase Pro** prior to commercial launch.
- **Railway:** Remains optional fallback infrastructure only; not required until ~500+ active customers or continuous background workers are needed.
