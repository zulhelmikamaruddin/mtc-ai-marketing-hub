'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { MtcLogoIcon } from '@/components/ui/Icons';

export default function SuperAdminMfaPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrCodeSvg, setQrCodeSvg] = useState<string | null>(null);
  const [secretKey, setSecretKey] = useState<string | null>(null);
  const [isEnrolling, setIsEnrolling] = useState(false);

  useEffect(() => {
    let active = true;
    async function initMfa() {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        router.push('/admin');
        return;
      }

      const { data: factors, error: listErr } = await supabase.auth.mfa.listFactors();
      if (!active) return;

      if (listErr) {
        setError(listErr.message);
        setChecking(false);
        return;
      }

      const verifiedTotp = factors?.totp?.find((f) => f.status === 'verified');
      if (verifiedTotp) {
        setFactorId(verifiedTotp.id);
        setIsEnrolling(false);
        setChecking(false);
        return;
      }

      // Clean up any stale unverified TOTP factors before enrolling a fresh QR
      const unverified = factors?.all?.filter((f) => f.factor_type === 'totp' && f.status === 'unverified') || [];
      for (const stale of unverified) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id });
      }

      const { data: enrolled, error: enrollErr } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'MTC Super Admin Authenticator',
      });

      if (!active) return;
      if (enrollErr || !enrolled) {
        setError(enrollErr?.message || 'Gagal menjana QR MFA. Pastikan MFA TOTP diaktifkan di Supabase Auth.');
        setChecking(false);
        return;
      }

      setFactorId(enrolled.id);
      setQrCodeSvg(enrolled.totp.qr_code);
      setSecretKey(enrolled.totp.secret);
      setIsEnrolling(true);
      setChecking(false);
    }

    initMfa();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        router.push('/admin');
        return;
      }
      if (!factorId) {
        setError('Faktor MFA belum sedia. Sila refresh halaman.');
        return;
      }
      const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({
        factorId,
      });
      if (chErr || !challenge) {
        setError(chErr?.message || 'Gagal memulakan cabaran MFA.');
        return;
      }
      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: code.trim(),
      });
      if (verErr) {
        setError(verErr.message);
        return;
      }
      router.push('/admin');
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
          <form onSubmit={handleVerify} className="card stack-md">
            <div className="row-center">
              <MtcLogoIcon size={32} />
              <div>
                <div style={{ fontSize: 15, fontWeight: 900 }}>
                  {isEnrolling ? 'Daftar 2FA / MFA Kali Pertama' : 'Pengesahan 2FA / MFA'}
                </div>
                <div style={{ fontSize: 10, color: 'var(--mint-soft)' }}>
                  Akses Super Admin memerlukan tahap AAL2
                </div>
              </div>
            </div>

            {error && (
              <div className="badge-danger" style={{ padding: 8, borderRadius: 10 }}>
                {error}
              </div>
            )}

            {checking ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>
                Menyediakan pengesahan MFA...
              </div>
            ) : (
              <>
                {isEnrolling && qrCodeSvg && (
                  <div className="stack-sm" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 11, color: '#CBD5E1' }}>
                      1. Imbas QR ini menggunakan <strong>Google Authenticator</strong> / <strong>Authy</strong> di telefon anda:
                    </div>
                    <div
                      style={{
                        background: '#FFFFFF',
                        padding: 10,
                        borderRadius: 14,
                        display: 'inline-block',
                        margin: '0 auto',
                      }}
                    >
                      <img src={qrCodeSvg} alt="QR Code MFA Super Admin" width={170} height={170} />
                    </div>
                    {secretKey && (
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                        Atau masukkan kunci manual:{' '}
                        <code style={{ color: 'var(--mint-soft)', fontWeight: 800, userSelect: 'all' }}>
                          {secretKey}
                        </code>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="field-label" htmlFor="mfa-code">
                    {isEnrolling ? '2. Masukkan Kod 6-Digit daripada Authenticator' : 'Kod 6-Digit Authenticator'}
                  </label>
                  <input
                    id="mfa-code"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    className="input-box"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    style={{ letterSpacing: '0.25em', fontSize: 16, textAlign: 'center', fontWeight: 800 }}
                  />
                </div>

                <button type="submit" className="btn-primary-mint" disabled={loading || code.length < 6}>
                  {loading ? 'Mengesahkan...' : 'Sahkan & Masuk Konsol Admin'}
                </button>
              </>
            )}
          </form>
        </main>
      </div>
    </div>
  );
}
