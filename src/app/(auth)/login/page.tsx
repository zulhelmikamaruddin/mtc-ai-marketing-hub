'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { MtcLogoIcon } from '@/components/ui/Icons';

export default function CustomerLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (!configured) {
        router.push('/');
        return;
      }
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, portal: 'customer' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Log masuk gagal.');
        return;
      }
      router.push(data.redirectTo || '/');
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
            <div style={{ textAlign: 'center' }} className="stack-sm">
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <MtcLogoIcon size={44} />
              </div>
              <h1 style={{ fontSize: 20, fontWeight: 900 }}>MTC AI Marketing Hub</h1>
              <p style={{ fontSize: 12, color: 'var(--mint-soft)', fontWeight: 700 }}>
                Your AI Marketing Team In Your Pocket
              </p>
            </div>

            <form onSubmit={handleLogin} className="card stack-md">
              <div style={{ fontSize: 14, fontWeight: 800 }}>Log Masuk Pemilik Workspace</div>
              {error && (
                <div className="badge-danger" style={{ padding: '8px 10px', borderRadius: 10 }}>
                  {error}
                </div>
              )}
              <div>
                <label className="field-label" htmlFor="cust-email">Emel</label>
                <input
                  id="cust-email"
                  type="email"
                  required
                  className="input-box"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@bisnes.my"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="cust-pass">Kata Laluan</label>
                <input
                  id="cust-pass"
                  type="password"
                  required
                  className="input-box"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <button type="submit" className="btn-primary-mint" disabled={loading}>
                {loading ? 'Mengesahkan...' : 'Log Masuk'}
              </button>
              {!configured && (
                <Link href="/" className="btn-ghost" style={{ width: '100%', textDecoration: 'none' }}>
                  Teruskan ke Pratonton Staging PWA →
                </Link>
              )}
            </form>

            <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }} className="stack-xs">
              <div>
                Belum ada akaun?{' '}
                <Link href="/register" style={{ color: 'var(--mint-soft)', fontWeight: 700 }}>
                  Daftar Sekarang
                </Link>
              </div>
              <div>
                <Link href="/admin/login" style={{ color: 'var(--text-dim)', fontSize: 11 }}>
                  Portal Super Admin (MFA Wajib) →
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
