import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { requireSuperAdmin } from '@/lib/auth/guards';

const adminSupportSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('reply_ticket'),
    ticketId: z.string().uuid(),
    message: z.string().min(2).max(2000),
    newStatus: z.enum(['open', 'replied', 'closed']).default('replied'),
  }),
  z.object({
    action: z.literal('publish_announcement'),
    title: z.string().min(4).max(160),
    body: z.string().min(5).max(2000),
    announcementType: z.enum(['system', 'maintenance', 'feature', 'billing']).default('system'),
    targetPlan: z.enum(['all', 'starter', 'business', 'agency']).default('all'),
    targetOwnerId: z.string().uuid().optional().nullable(),
    reason: z.string().min(4).max(300),
  }),
  z.object({
    action: z.literal('toggle_announcement'),
    announcementId: z.string().uuid(),
    isActive: z.boolean(),
    reason: z.string().min(4).max(300),
  }),
]);

export async function GET() {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase } = admin;

  const [{ data: tickets }, { data: announcements }] = await Promise.all([
    supabase
      .from('support_tickets')
      .select('id, ticket_code, owner_id, workspace_id, subject, category, priority, status, messages, created_at, updated_at, profiles(full_name, email, customer_code)')
      .order('updated_at', { ascending: false })
      .limit(100),
    supabase
      .from('announcements')
      .select('id, title, body, announcement_type, target_plan, target_owner_id, is_active, published_at')
      .order('published_at', { ascending: false })
      .limit(50),
  ]);

  return NextResponse.json({
    ok: true,
    source: 'supabase_live',
    tickets: tickets || [],
    announcements: announcements || [],
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase, adminId, email } = admin;
  const raw = await req.json().catch(() => null);
  const parsed = adminSupportSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ code: 'VALIDATION_ERROR', issues: parsed.error.issues }, { status: 400 });
  }

  const reqId = `sup_${randomUUID()}`;
  const data = parsed.data;

  if (data.action === 'reply_ticket') {
    const { data: ticket } = await supabase
      .from('support_tickets')
      .select('id, status, messages')
      .eq('id', data.ticketId)
      .maybeSingle();

    if (!ticket) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Tiket tidak ditemui.' }, { status: 404 });
    }

    const messages = Array.isArray(ticket.messages) ? [...ticket.messages] : [];
    messages.push({
      sender: 'super_admin',
      senderEmail: email,
      text: data.message,
      at: new Date().toISOString(),
    });

    const { data: updated, error } = await supabase
      .from('support_tickets')
      .update({ messages, status: data.newStatus, updated_at: new Date().toISOString() })
      .eq('id', ticket.id)
      .select('*')
      .single();

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: `support_ticket_${data.newStatus}`,
      target_type: 'support_tickets',
      target_id: ticket.id,
      before_state: { status: ticket.status },
      after_state: { status: data.newStatus },
      reason: `Balasan Super Admin pada tiket ${ticket.id}`,
    });

    return NextResponse.json({ ok: true, ticket: updated });
  }

  if (data.action === 'publish_announcement') {
    const { data: created, error } = await supabase
      .from('announcements')
      .insert({
        title: data.title,
        body: data.body,
        announcement_type: data.announcementType,
        target_plan: data.targetPlan,
        target_owner_id: data.targetOwnerId || null,
        is_active: true,
        created_by: adminId,
      })
      .select('*')
      .single();

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: reqId,
      action: 'announcement_published',
      target_type: 'announcements',
      target_id: created.id,
      after_state: created,
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, announcement: created }, { status: 201 });
  }

  // toggle_announcement
  const { error } = await supabase
    .from('announcements')
    .update({ is_active: data.isActive })
    .eq('id', data.announcementId);

  if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

  await supabase.from('admin_audit_logs').insert({
    actor_admin_id: adminId,
    request_id: reqId,
    action: data.isActive ? 'announcement_activated' : 'announcement_deactivated',
    target_type: 'announcements',
    target_id: data.announcementId,
    after_state: { is_active: data.isActive },
    reason: data.reason,
  });

  return NextResponse.json({ ok: true, isActive: data.isActive });
}
