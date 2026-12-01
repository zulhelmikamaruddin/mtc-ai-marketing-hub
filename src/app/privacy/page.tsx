import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Dasar Privasi (PDPA) — MTC AI Marketing Hub',
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-[#080B12] text-slate-100 px-4 py-10">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold text-[#36E6B2]">Dasar Privasi (PDPA Malaysia)</h1>
          <Link href="/login" className="text-xs text-slate-400 underline">
            Kembali ke Log Masuk
          </Link>
        </div>
        <p className="text-xs text-slate-400">Tarikh Kemas Kini Terakhir: 2 Disember 2026 • MTC AI Marketing Hub</p>

        <section className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-3 text-sm text-slate-200 leading-relaxed">
          <h2 className="font-bold text-white">1. Data yang Dikumpul</h2>
          <p>
            Kami hanya mengumpul maklumat yang diperlukan untuk mengendalikan platform automasi pemasaran anda: e-mel akaun,
            profil perniagaan (<em>Brand Intelligence Profile</em>), katalog produk, token akses OAuth media sosial yang
            disulitkan (AES-256-GCM), ID Telegram bagi sambungan AI Marketing PA yang disahkan, serta rujukan pembayaran manual.
            Kami <strong>tidak pernah</strong> menyimpan kata laluan perbankan, nombor kad kredit/debit, atau CVV anda.
          </p>

          <h2 className="font-bold text-white pt-2">2. Penggunaan & Pengasingan Data (Multi-Tenant)</h2>
          <p>
            Setiap pelanggan diasingkan sepenuhnya menggunakan PostgreSQL Row Level Security (RLS). Profil jenama, draf kandungan,
            aset imej (bucket peribadi <code>brand-media</code>), dan resit pembayaran (bucket peribadi <code>payment-receipts</code>)
            hanya boleh diakses oleh pemilik akaun yang disahkan. Kandungan tidak pernah diterbitkan ke media sosial tanpa kelulusan
            eksplisit pemilik terlebih dahulu.
          </p>

          <h2 className="font-bold text-white pt-2">3. Tempoh Penyimpanan & Pemadaman Data</h2>
          <p>
            Aset media disimpan mengikut polisi penyimpanan 30 hari atau sepanjang langganan aktif. Anda boleh memutuskan sambungan
            akaun media sosial atau Telegram PA pada bila-bila masa melalui aplikasi, atau memohon pemadaman penuh data akaun
            melalui halaman{' '}
            <Link href="/data-deletion" className="text-[#36E6B2] underline">
              Arahan Pemadaman Data
            </Link>
            .
          </p>

          <h2 className="font-bold text-white pt-2">4. Hubungi Pegawai Privasi</h2>
          <p>
            Untuk pertanyaan berkaitan Akta Perlindungan Data Peribadi 2010 (PDPA) Malaysia, hubungi sokongan rasmi melalui
            tiket sokongan dalam aplikasi MTC AI Marketing Hub.
          </p>
        </section>
      </div>
    </main>
  );
}
