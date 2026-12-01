# MTC AI Marketing Hub — Business & Marketing Metrics Guide

Dokumen ini menerangkan definisi rasmi metrik hasil, kos AI, margin sumbangan, dan analitik pemasaran pelanggan bagi mengelakkan sebarang data rekaan.

---

## 1. Metrik Hasil & Pengebilan (Super Admin)

| Metrik | Definisi Rasmi | Sumber Data |
|---|---|---|
| **MRR (Monthly Recurring Revenue)** | Jumlah harga pelan bulanan bagi langganan berstatus `active` sahaja. | `subscriptions` + `plan_versions` |
| **ARR (Annualized Recurring Revenue)** | `12 × MRR` | Dikira daripada MRR |
| **Actual Collected Revenue** | Jumlah bayaran sebenar yang telah disahkan (`status = 'approved'`). **Diasingkan** daripada MRR. | `manual_payment_submissions` / `billing_events` |
| **Pending Payments** | Jumlah dan bilangan serahan bayaran manual yang masih menunggu semakan Super Admin. | `manual_payment_submissions` (`status = 'pending'`) |
| **Refunded & Net Collected** | `Net Collected = Actual Collected - Refunded`. | `manual_payment_submissions` (`status = 'refunded'`) |
| **Churn Rate (%)** | `(Cancelled + Expired) / (Active + Cancelled + Expired) × 100`. Dipaparkan `N/A` jika penyebut = 0. | `subscriptions` |

---

## 2. Metrik Kos AI & Margin Sumbangan (Super Admin)

- **Estimated AI Cost (`estimated_cost_myr`):** Anggaran kos berdasarkan token input/output dalam `ai_runs`.
- **Actual AI Cost (`actual_cost_myr`):** Kos sebenar daripada invois penyedia apabila direkodkan. Jika belum direkodkan, sistem memaparkan `N/A (belum direkod daripada invois penyedia)`.
- **Mock Cost (`cost_basis = 'mock_zero'`):** RM0 untuk panggilan adapter simulasi / free-tier.
- **Infrastructure & Payment Fees:** Direkodkan dalam `cost_ledger` (RM0 sepanjang pembangunan).
- **Contribution Profit & Margin:**
  - `Contribution Profit = Net Collected Revenue - (Effective AI Cost + Infrastructure + Payment Fees)`
  - `Contribution Margin (%) = Contribution Profit / Net Collected Revenue × 100` (`N/A` jika hasil = RM0).
- **Kawalan Bajet:** Had harian & bulanan boleh dikonfigurasi dalam `system_settings.ai_cost_alerts` dan memberi amaran automatik apabila penggunaan mencapai ambang (lalai 80%).

---

## 3. Metrik Pemasaran Pelanggan (`AI Analyst` & `AI Strategist`)

- Metrik (`views`, `impressions`, `reach`, `engagement`, `followers`) diambil daripada `metric_snapshots` dan status penerbitan daripada `publish_jobs`.
- **Peraturan Jujur (`N/A`):** Sebarang metrik yang tidak tersedia daripada API platform (cth. Telegram Channel tiada reach, atau penerbitan langsung belum diaktifkan) dipaparkan sebagai **`N/A`** dan **tidak pernah** digantikan dengan `0` atau nombor rekaan.
- **Engagement Rate:** Sentiasa melabelkan penyebut secara eksplisit (`reach` atau `impressions`, atau `N/A`).
