'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { MtcLogoIcon } from '@/components/ui/Icons';

export default function CustomerRegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setMessage('Mod Staging Lokal: Sila konfigurasi Supabase di .env.local untuk pendaftaran sebenar.');
        return;
      }
      const { error: signUpErr } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
        },
      });
      if (signUpErr) {
        setError(signUpErr.message);
        return;
      }
      setMessage('Pendaftaran berjaya! Sila semak emel anda untuk pengesahan sebelum melengkapkan Brand Intelligence Profile.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="outer-stage">
      <div className="app-shell">
        <div className="glow-top" />
        <div className="glow-bottom" />
        <main className="main-scroll" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div className="stack-lg">
            <div style={{ textAlign: 'center' }} className="stack-xs">
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <MtcLogoIcon size={40} />
              </div>
              <h1 style={{ fontSize: 19, fontWeight: 900 }}>Daftar Akaun Baharu</h1>
              <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Profil Brand Intelligence baharu bermula kosong & diasingkan dengan RLS.
              </p>
            </div>

            <form onSubmit={handleRegister} className="card stack-md">
              {error && <div className="badge-danger" style={{ padding: 8, borderRadius: 10 }}>{error}</div>}
              {message && <div className="badge-mint" style={{ padding: 8, borderRadius: 10 }}>{message}</div>}
              <div>
                <label className="field-label" htmlFor="reg-name">Nama Penuh Pemilik</label>
                <input id="reg-name" required className="input-box" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nama anda" />
              </div>
              <div>
                <label className="field-label" htmlFor="reg-email">Emel Bisnes</label>
                <input id="reg-email" type="email" required className="input-box" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="anda@bisnes.my" />
              </div>
              <div>
                <label className="field-label" htmlFor="reg-pass">Kata Laluan (min. 8 aksara)</label>
                <input id="reg-pass" type="password" minLength={8} required className="input-box" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </div>
              <button type="submit" className="btn-primary-violet" disabled={loading}>
                {loading ? 'Mendaftar...' : 'Cipta Akaun Workspace'}
              </button>
              {!isSupabaseConfigured() && (
                <div style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'center' }}>
                  Supabase staging belum dikonfigurasi dalam `.env.local`.
                </div>
              )}
            </form>

            <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
              Sudah mempunyai akaun?{' '}
              <Link href="/login" style={{ color: 'var(--mint-soft)', fontWeight: 700 }}>
                Log Masuk
              </Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
