'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { MtcLogoIcon } from '@/components/ui/Icons';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setError('Supabase belum dikonfigurasi.');
        return;
      }
      const redirectTo = `${window.location.origin}/login`;
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      });
      if (resetErr) {
        setError(resetErr.message);
        return;
      }
      setMessage('Pautan pemulihan kata laluan telah dihantar ke emel anda (jika berdaftar).');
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
          <form onSubmit={handleReset} className="card stack-md">
            <div className="row-center">
              <MtcLogoIcon size={32} />
              <div>
                <div style={{ fontSize: 15, fontWeight: 900 }}>Pemulihan Kata Laluan</div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Pelanggan & Super Admin</div>
              </div>
            </div>
            {error && <div className="badge-danger" style={{ padding: 8, borderRadius: 10 }}>{error}</div>}
            {message && <div className="badge-mint" style={{ padding: 8, borderRadius: 10 }}>{message}</div>}
            <div>
              <label className="field-label" htmlFor="fp-email">Emel Berdaftar</label>
              <input
                id="fp-email"
                type="email"
                required
                className="input-box"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="anda@bisnes.my"
              />
            </div>
            <button type="submit" className="btn-primary-violet" disabled={loading}>
              {loading ? 'Menghantar...' : 'Hantar Pautan Tetapan Semula'}
            </button>
            <div style={{ textAlign: 'center', fontSize: 11 }}>
              <Link href="/login" style={{ color: 'var(--mint-soft)' }}>← Kembali ke Log Masuk</Link>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
