'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { MtcLogoIcon } from '@/components/ui/Icons';

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (!configured) {
        router.push('/admin');
        return;
      }
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, portal: 'admin' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Log masuk Super Admin gagal.');
        return;
      }
      router.push(data.redirectTo || '/admin');
      router.refresh();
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
              <h1 style={{ fontSize: 19, fontWeight: 900 }}>MTC Super Admin</h1>
              <span className="badge-violet">PORTAL SUPER ADMIN BERASINGAN</span>
            </div>

            <form onSubmit={handleAdminLogin} className="card stack-md">
              {error && <div className="badge-danger" style={{ padding: 8, borderRadius: 10 }}>{error}</div>}
              <div>
                <label className="field-label" htmlFor="adm-email">Emel Super Admin</label>
                <input id="adm-email" type="email" required className="input-box" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@mtchub.my" />
              </div>
              <div>
                <label className="field-label" htmlFor="adm-pass">Kata Laluan</label>
                <input id="adm-pass" type="password" required className="input-box" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </div>
              <button type="submit" className="btn-primary-violet" disabled={loading}>
                {loading ? 'Mengesahkan...' : 'Log Masuk Konsol Super Admin →'}
              </button>
              {!configured && (
                <Link href="/admin" className="btn-ghost" style={{ width: '100%', textDecoration: 'none' }}>
                  Buka Pratonton Staging Super Admin →
                </Link>
              )}
            </form>

            <div style={{ textAlign: 'center', fontSize: 11 }}>
              <Link href="/login" style={{ color: 'var(--text-muted)' }}>
                ← Kembali ke Log Masuk Pelanggan
              </Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
