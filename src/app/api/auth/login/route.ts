import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  checkLoginRateLimit,
  clearLoginAttempts,
  recordFailedLogin,
} from '@/lib/auth/rate-limit';

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  portal: z.enum(['customer', 'admin']).default('customer'),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: 'INVALID_INPUT', message: 'Format emel atau kata laluan tidak sah.' },
      { status: 400 }
    );
  }

  const { email, password, portal } = parsed.data;
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rateKey = `${portal}:${email.toLowerCase()}:${ip}`;

  const rl = checkLoginRateLimit(rateKey);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        code: 'RATE_LIMITED',
        message: `Terlalu banyak percubaan log masuk. Sila cuba semula selepas ${rl.retryAfterSeconds} saat.`,
      },
      { status: 429 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { code: 'SUPABASE_NOT_CONFIGURED', message: 'Supabase belum dikonfigurasi.' },
      { status: 503 }
    );
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    recordFailedLogin(rateKey);
    return NextResponse.json(
      { code: 'INVALID_CREDENTIALS', message: error?.message || 'Emel atau kata laluan tidak tepat.' },
      { status: 401 }
    );
  }

  if (portal === 'admin') {
    const { data: adminRow } = await supabase
      .from('admin_users')
      .select('id, role, is_active')
      .eq('id', data.user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (!adminRow) {
      await supabase.auth.signOut();
      recordFailedLogin(rateKey);
      return NextResponse.json(
        { code: 'FORBIDDEN', message: 'Akaun ini tidak berada dalam senarai kebenaran Super Admin.' },
        { status: 403 }
      );
    }

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminRow.id,
      request_id: `login_${Date.now()}`,
      action: 'SUPER_ADMIN_LOGIN',
      target_type: 'admin_session',
      target_id: adminRow.id,
      reason: 'Log masuk sah Super Admin (email/password + allowlist)',
    });
  }

  clearLoginAttempts(rateKey);
  return NextResponse.json({
    ok: true,
    portal,
    userId: data.user.id,
    redirectTo: portal === 'admin' ? '/admin' : '/',
  });
}
