import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Pemadaman Data Pelanggan — MTC AI Marketing Hub',
};

export default function DataDeletionPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  return (
    <main className="min-h-screen bg-[#080B12] text-slate-100 px-4 py-10">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold text-[#36E6B2]">Arahan & Status Pemadaman Data</h1>
          <Link href="/privacy" className="text-xs text-slate-400 underline">
            Dasar Privasi
          </Link>
        </div>

        <DataDeletionCodeBanner searchParams={searchParams} />

        <section className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-3 text-sm text-slate-200 leading-relaxed">
          <h2 className="font-bold text-white">Cara Memadam Data Anda</h2>
          <ol className="list-decimal list-inside space-y-2">
            <li>
              <strong>Putuskan Sambungan Sosial / Telegram:</strong> Buka Customer App &rarr; <em>More</em> &rarr;{' '}
              <em>Social Media Accounts</em> atau <em>AI Marketing PA</em> dan tekan <strong>Disconnect</strong> untuk
              memadam token akses serta-merta.
            </li>
            <li>
              <strong>Permohonan Pemadaman Penuh Akaun:</strong> Hantar tiket sokongan bertajuk{' '}
              <code>PERMOHONAN PEMADAMAN AKAUN</code> daripada akaun berdaftar anda. Semua profil, aset media, dan rekod
              sambungan akan dipadam dalam tempoh 14 hari bekerja (kecuali rekod invois yang diwajibkan oleh undang-undang percukaian).
            </li>
          </ol>
        </section>
      </div>
    </main>
  );
}

async function DataDeletionCodeBanner({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  if (!params?.code) return null;

  return (
    <div className="rounded-xl border border-[#36E6B2]/40 bg-[#36E6B2]/10 p-4 text-xs text-[#36E6B2]">
      <strong>Kod Pengesahan Pemadaman Meta Diterima:</strong> <code>{params.code}</code> — Permintaan anda telah
      direkodkan untuk pemprosesan pemadaman data berpandukan PDPA.
    </div>
  );
}
