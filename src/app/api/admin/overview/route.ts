import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/auth/guards';

export async function GET() {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase } = admin;
  const [{ count: customerCount }, { count: wsTotal }, { count: wsActive }, { data: recentAudits }] =
    await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('workspaces').select('id', { count: 'exact', head: true }),
      supabase
        .from('workspaces')
        .select('id', { count: 'exact', head: true })
        .eq('lifecycle_status', 'active'),
      supabase
        .from('admin_audit_logs')
        .select('id, action, target_type, reason, created_at')
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

  return NextResponse.json({
    ok: true,
    source: 'supabase_live',
    adminEmail: admin.email,
    metrics: {
      totalCustomers: customerCount ?? 0,
      totalWorkspaces: wsTotal ?? 0,
      activeWorkspaces: wsActive ?? 0,
    },
    recentAudits: recentAudits || [],
  });
}
