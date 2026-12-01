import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireSuperAdmin } from '@/lib/auth/guards';
import { encryptSecret } from '@/lib/security/crypto';
import { DEFAULT_BOT_TARGET_CAPACITY } from '@/lib/telegram/bot-pool';

const AdminTelegramActionSchema = z.object({
  action: z.enum([
    'register_bot',
    'update_capacity',
    'toggle_status',
    'safe_reassign_customer',
    'retry_failed_message',
  ]),
  botCode: z.string().min(2).max(40).optional(),
  username: z.string().min(3).max(80).optional(),
  botToken: z.string().min(10).max(200).optional(),
  botId: z.string().uuid().optional(),
  targetCapacity: z.number().int().min(1).max(10000).optional(),
  status: z.enum(['active', 'paused', 'draining', 'revoked']).optional(),
  ownerId: z.string().uuid().optional(),
  messageId: z.string().uuid().optional(),
  reason: z.string().min(3, 'Sebab wajib diisi untuk rekod audit.').max(300),
});

export async function GET() {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const { supabase } = admin;
  // NEVER select token_ciphertext or webhook_secret_ciphertext in GET responses
  const [{ data: bots }, { data: queue }, { data: errors }] = await Promise.all([
    supabase
      .from('telegram_pa_bots')
      .select('id, bot_code, username, status, target_capacity, assigned_count, webhook_status, last_heartbeat_at, created_at')
      .order('created_at', { ascending: true }),
    supabase
      .from('telegram_outbound_queue')
      .select('id, notification_type, state, attempts, last_error, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('telegram_bot_error_logs')
      .select('id, bot_id, error_code, error_message, created_at')
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  const botList = bots || [];
  const queueList = queue || [];

  return NextResponse.json({
    ok: true,
    summary: {
      totalBots: botList.length,
      activeBots: botList.filter((b) => b.status === 'active').length,
      inactiveBots: botList.filter((b) => b.status !== 'active').length,
      totalAssignedCustomers: botList.reduce((sum, b) => sum + (b.assigned_count || 0), 0),
      queuedMessages: queueList.filter((q) => q.state === 'queued').length,
      failedMessages: queueList.filter((q) => q.state === 'failed' || q.state === 'dead_letter').length,
    },
    bots: botList,
    failedQueue: queueList.filter((q) => q.state === 'failed' || q.state === 'dead_letter'),
    errorLogs: errors || [],
  });
}

export async function POST(request: NextRequest) {
  const admin = await requireSuperAdmin();
  if (!admin.ok) return admin.response;

  const body = await request.json().catch(() => null);
  const parsed = AdminTelegramActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Permintaan tidak sah.' },
      { status: 400 }
    );
  }

  const { supabase, adminId } = admin;
  const data = parsed.data;
  const requestId = `adm_tg_${Date.now()}`;

  if (data.action === 'register_bot') {
    if (!data.botCode || !data.username || !data.botToken) {
      return NextResponse.json(
        { code: 'MISSING_FIELDS', message: 'botCode, username dan botToken wajib diisi.' },
        { status: 400 }
      );
    }
    const webhookSecret = crypto.randomBytes(24).toString('hex');
    const cleanUser = data.username.startsWith('@') ? data.username : `@${data.username}`;

    const { data: created, error } = await supabase
      .from('telegram_pa_bots')
      .insert({
        bot_code: data.botCode.trim().toUpperCase(),
        username: cleanUser,
        token_ciphertext: encryptSecret(data.botToken.trim()),
        webhook_secret_ciphertext: encryptSecret(webhookSecret),
        status: 'active',
        target_capacity: data.targetCapacity ?? DEFAULT_BOT_TARGET_CAPACITY,
        webhook_status: 'pending',
      })
      .select('id, bot_code, username, status, target_capacity, assigned_count, webhook_status')
      .single();

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: requestId,
      action: 'REGISTER_TELEGRAM_PA_BOT',
      target_type: 'telegram_pa_bot',
      target_id: created.id,
      after_state: { bot_code: created.bot_code, username: created.username, target_capacity: created.target_capacity },
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, bot: created }, { status: 201 });
  }

  if (data.action === 'update_capacity' && data.botId && data.targetCapacity) {
    // Existing customers are NEVER disconnected when capacity is lowered
    await supabase
      .from('telegram_pa_bots')
      .update({ target_capacity: data.targetCapacity, updated_at: new Date().toISOString() })
      .eq('id', data.botId);

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: requestId,
      action: 'UPDATE_TELEGRAM_BOT_CAPACITY',
      target_type: 'telegram_pa_bot',
      target_id: data.botId,
      after_state: { target_capacity: data.targetCapacity },
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, botId: data.botId, targetCapacity: data.targetCapacity });
  }

  if (data.action === 'toggle_status' && data.botId && data.status) {
    await supabase
      .from('telegram_pa_bots')
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq('id', data.botId);

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: requestId,
      action: 'UPDATE_TELEGRAM_BOT_STATUS',
      target_type: 'telegram_pa_bot',
      target_id: data.botId,
      after_state: { status: data.status },
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, botId: data.botId, status: data.status });
  }

  if (data.action === 'safe_reassign_customer' && data.ownerId && data.botId) {
    // Safe reassignment requires authenticated relink + user /start on new bot (never assumes chat transfers)
    await supabase
      .from('telegram_links')
      .update({
        bot_id: data.botId,
        relink_required: true,
        updated_at: new Date().toISOString(),
      })
      .eq('owner_id', data.ownerId);

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: requestId,
      action: 'SAFE_REASSIGN_TELEGRAM_CUSTOMER',
      target_type: 'telegram_link',
      target_id: data.ownerId,
      after_state: { new_bot_id: data.botId, relink_required: true },
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, ownerId: data.ownerId, newBotId: data.botId, relinkRequired: true });
  }

  if (data.action === 'retry_failed_message' && data.messageId) {
    await supabase
      .from('telegram_outbound_queue')
      .update({
        state: 'queued',
        next_attempt_at: new Date().toISOString(),
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', data.messageId);

    await supabase.from('admin_audit_logs').insert({
      actor_admin_id: adminId,
      request_id: requestId,
      action: 'RETRY_TELEGRAM_NOTIFICATION',
      target_type: 'telegram_outbound_queue',
      target_id: data.messageId,
      reason: data.reason,
    });

    return NextResponse.json({ ok: true, messageId: data.messageId, state: 'queued' });
  }

  return NextResponse.json({ code: 'INVALID_ACTION', message: 'Tindakan admin tidak lengkap.' }, { status: 400 });
}
