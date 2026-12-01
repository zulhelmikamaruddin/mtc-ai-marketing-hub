import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Terma Perkhidmatan — MTC AI Marketing Hub',
};

export default function TermsOfServicePage() {
  return (
    <main className="min-h-screen bg-[#080B12] text-slate-100 px-4 py-10">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold text-[#36E6B2]">Terma Perkhidmatan</h1>
          <Link href="/login" className="text-xs text-slate-400 underline">
            Kembali ke Log Masuk
          </Link>
        </div>
        <p className="text-xs text-slate-400">Tarikh Kemas Kini Terakhir: 2 Disember 2026 • MTC AI Marketing Hub</p>

        <section className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-3 text-sm text-slate-200 leading-relaxed">
          <h2 className="font-bold text-white">1. Pelan Langganan & Kuota</h2>
          <p>
            MTC AI Marketing Hub menawarkan pelan Starter (RM49/bln), Business (RM99/bln), dan Agency (RM299/bln) dengan kuota
            akaun sosial, Master Content, Master Image, dan kredit AI Chat yang ditetapkan pada peringkat pelayan. Semua pelan
            tertakluk kepada had maksimum 2 kitaran Master Content bagi setiap jenama sehari (slot pagi dan malam).
          </p>

          <h2 className="font-bold text-white pt-2">2. Kelulusan Pemilik & Pematuhan Kandungan</h2>
          <p>
            Pemilik workspace bertanggungjawab menyemak dan meluluskan setiap kandungan sebelum penerbitan. Sebarang suntingan
            kandungan membatalkan kelulusan terdahulu secara automatik. Sistem menyekat kandungan penipuan, testimoni palsu, dan
            tuntutan pulangan kewangan terjamin pada semua pelan.
          </p>

          <h2 className="font-bold text-white pt-2">3. Pembayaran, Pembaharuan & Turun Taraf</h2>
          <p>
            Semasa fasa beta/awal, pengaktifan langganan dilakukan melalui pengesahan pembayaran manual oleh Super Admin. Muat
            naik resit tidak mengaktifkan pelan secara automatik. Sekiranya anda menurunkan taraf pelan, data sedia ada tidak akan
            dipadam secara senyap.
          </p>

          <h2 className="font-bold text-white pt-2">4. Pematuhan API Pihak Ketiga</h2>
          <p>
            Sambungan rasmi ke Facebook Page, Instagram Professional, Threads, TikTok, dan Telegram Channel tertakluk kepada polisi
            dan had kadar API setiap platform. Facebook Personal dan Facebook Group kekal sebagai tugasan manual sahaja.
          </p>
        </section>
      </div>
    </main>
  );
}
