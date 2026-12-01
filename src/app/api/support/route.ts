import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireCustomerSession } from '@/lib/auth/guards';

const createTicketSchema = z.object({
  action: z.literal('create_ticket').default('create_ticket'),
  subject: z.string().min(4).max(160),
  category: z.enum(['billing', 'technical', 'account', 'general']).default('general'),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  message: z.string().min(5).max(2000),
});

const replyTicketSchema = z.object({
  action: z.literal('reply_ticket'),
  ticketId: z.string().uuid(),
  message: z.string().min(2).max(2000),
});

const notifPrefsSchema = z.object({
  morningBriefingTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  dailyReportTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  nonCriticalEnabled: z.boolean().optional(),
  channels: z.object({ in_app: z.boolean(), telegram: z.boolean() }).optional(),
});

export async function GET() {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;

  const [{ data: tickets }, { data: announcements }, { data: notifPrefs }] = await Promise.all([
    supabase
      .from('support_tickets')
      .select('id, ticket_code, subject, category, priority, status, messages, created_at, updated_at')
      .eq('owner_id', customer.userId)
      .order('updated_at', { ascending: false })
      .limit(25),
    supabase
      .from('announcements')
      .select('id, title, body, announcement_type, target_plan, published_at')
      .eq('is_active', true)
      .in('target_plan', ['all', customer.planCode])
      .order('published_at', { ascending: false })
      .limit(15),
    supabase
      .from('notification_preferences')
      .select('morning_briefing_time, daily_report_time, channels, non_critical_enabled')
      .eq('workspace_id', customer.workspaceId)
      .maybeSingle(),
  ]);

  return NextResponse.json({
    ok: true,
    tickets: tickets || [],
    announcements: announcements || [],
    notificationPreferences: notifPrefs || {
      morning_briefing_time: '07:00',
      daily_report_time: '23:00',
      channels: { in_app: true, telegram: true },
      non_critical_enabled: true,
    },
  });
}

export async function POST(req: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;
  const raw = await req.json().catch(() => null);

  if (raw?.action === 'reply_ticket') {
    const parsed = replyTicketSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ code: 'VALIDATION_ERROR', issues: parsed.error.issues }, { status: 400 });
    }

    const { data: ticket } = await supabase
      .from('support_tickets')
      .select('id, owner_id, messages, status')
      .eq('id', parsed.data.ticketId)
      .eq('owner_id', customer.userId)
      .maybeSingle();

    if (!ticket) {
      return NextResponse.json({ code: 'NOT_FOUND', message: 'Tiket tidak ditemui.' }, { status: 404 });
    }

    const messages = Array.isArray(ticket.messages) ? [...ticket.messages] : [];
    messages.push({
      sender: 'customer',
      senderEmail: customer.email,
      text: parsed.data.message,
      at: new Date().toISOString(),
    });

    const { data: updated, error } = await supabase
      .from('support_tickets')
      .update({
        messages,
        status: ticket.status === 'closed' ? 'open' : ticket.status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', ticket.id)
      .eq('owner_id', customer.userId)
      .select('id, ticket_code, status, messages, updated_at')
      .single();

    if (error) {
      return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, ticket: updated });
  }

  const parsed = createTicketSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ code: 'VALIDATION_ERROR', issues: parsed.error.issues }, { status: 400 });
  }

  const ticketCode = `TKT-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const { data: created, error } = await supabase
    .from('support_tickets')
    .insert({
      ticket_code: ticketCode,
      owner_id: customer.userId,
      workspace_id: customer.workspaceId,
      subject: parsed.data.subject,
      category: parsed.data.category,
      priority: parsed.data.priority,
      status: 'open',
      messages: [
        {
          sender: 'customer',
          senderEmail: customer.email,
          text: parsed.data.message,
          at: new Date().toISOString(),
        },
      ],
    })
    .select('id, ticket_code, subject, category, priority, status, messages, created_at')
    .single();

  if (error) {
    return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, ticket: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;
  const raw = await req.json().catch(() => null);
  const parsed = notifPrefsSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ code: 'VALIDATION_ERROR', issues: parsed.error.issues }, { status: 400 });
  }

  const { data: updated, error } = await supabase
    .from('notification_preferences')
    .upsert(
      {
        workspace_id: customer.workspaceId,
        morning_briefing_time: parsed.data.morningBriefingTime ?? '07:00',
        daily_report_time: parsed.data.dailyReportTime ?? '23:00',
        non_critical_enabled: parsed.data.nonCriticalEnabled ?? true,
        channels: parsed.data.channels ?? { in_app: true, telegram: true },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'workspace_id' }
    )
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, notificationPreferences: updated });
}
