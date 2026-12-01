import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireCustomerSession } from '@/lib/auth/guards';
import {
  buildPublishIdempotencyKey,
  computeRetryBackoffSeconds,
  getProviderCapabilities,
  verifyPublishEligibility,
  type SocialProvider,
} from '@/lib/connectors';

const ScheduleJobSchema = z.object({
  revisionId: z.string().uuid(),
  destinationId: z.string().uuid(),
  scheduledAtUtc: z.string().datetime(),
});

const MutateJobSchema = z.object({
  jobId: z.string().uuid(),
  action: z.enum(['retry', 'cancel', 'complete_manual']),
});

export async function GET() {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;

  const { data: jobs, error } = await supabase
    .from('publish_jobs')
    .select(
      'id, revision_id, approval_id, destination_id, scheduled_at_utc, state, idempotency_key, attempts, max_attempts, external_post_id, published_at, last_error_code, last_error_message, adapter_mode, manual_completed_at, created_at, social_accounts(provider, display_name, status), content_revisions(platform, caption, version, status)'
    )
    .eq('workspace_id', customer.workspaceId)
    .order('scheduled_at_utc', { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    workspaceId: customer.workspaceId,
    livePublicPostingEnabled: false,
    jobs: jobs || [],
  });
}

export async function POST(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const body = await request.json().catch(() => null);
  const parsed = ScheduleJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: 'VALIDATION_ERROR', message: 'Data penjadualan tidak sah.' },
      { status: 400 }
    );
  }

  const { supabase, data: customer } = session;
  const { revisionId, destinationId, scheduledAtUtc } = parsed.data;

  const [{ data: rev }, { data: acc }, { data: approval }, { data: ws }] = await Promise.all([
    supabase
      .from('content_revisions')
      .select('id, content_hash, status')
      .eq('id', revisionId)
      .eq('workspace_id', customer.workspaceId)
      .maybeSingle(),
    supabase
      .from('social_accounts')
      .select('id, provider, status, token_expires_at')
      .eq('id', destinationId)
      .eq('workspace_id', customer.workspaceId)
      .maybeSingle(),
    supabase
      .from('approvals')
      .select('id, decision, revision_hash')
      .eq('revision_id', revisionId)
      .eq('workspace_id', customer.workspaceId)
      .order('approved_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('workspaces')
      .select('lifecycle_status')
      .eq('id', customer.workspaceId)
      .single(),
  ]);

  if (!rev || !acc || !ws) {
    return NextResponse.json(
      { code: 'NOT_FOUND', message: 'Semakan kandungan atau akaun destinasi tidak ditemui.' },
      { status: 404 }
    );
  }

  const provider = acc.provider as SocialProvider;
  const caps = getProviderCapabilities(provider);
  const idempotencyKey = buildPublishIdempotencyKey(destinationId, revisionId, scheduledAtUtc);

  // Manual platforms (Facebook Personal / Group) require owner approval too, then queue as manual_required
  if (caps.isManualOnly) {
    if (!approval || approval.decision !== 'approved' || approval.revision_hash !== rev.content_hash) {
      return NextResponse.json(
        { code: 'APPROVAL_REQUIRED', message: 'Kelulusan pemilik wajib sebelum menjadualkan tugasan manual.' },
        { status: 422 }
      );
    }

    const { data: manualJob, error } = await supabase
      .from('publish_jobs')
      .upsert(
        {
          workspace_id: customer.workspaceId,
          revision_id: rev.id,
          approval_id: approval.id,
          destination_id: acc.id,
          scheduled_at_utc: scheduledAtUtc,
          state: 'manual_required',
          idempotency_key: idempotencyKey,
          next_attempt_at: scheduledAtUtc,
          adapter_mode: 'mock_adapter',
        },
        { onConflict: 'idempotency_key' }
      )
      .select('id, state, idempotency_key, scheduled_at_utc')
      .single();

    if (error) return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, job: manualJob, manualTask: true }, { status: 201 });
  }

  // Strict pre-schedule eligibility gate for official API connectors
  const check = verifyPublishEligibility({
    globalEmergencyPause: false,
    workspaceLifecycleStatus: ws.lifecycle_status as 'active' | 'suspended',
    revisionStatus: rev.status,
    approvalDecision: approval?.decision || null,
    approvalRevisionHash: approval?.revision_hash || null,
    currentRevisionHash: rev.content_hash,
    accountStatus: acc.status,
    tokenExpiresAt: acc.token_expires_at,
    provider,
  });

  if (!check.eligible || !approval) {
    return NextResponse.json(
      { code: check.reasonCode || 'NOT_ELIGIBLE', message: check.message },
      { status: 422 }
    );
  }

  const { data: job, error } = await supabase
    .from('publish_jobs')
    .upsert(
      {
        workspace_id: customer.workspaceId,
        revision_id: rev.id,
        approval_id: approval.id,
        destination_id: acc.id,
        scheduled_at_utc: scheduledAtUtc,
        state: 'queued',
        idempotency_key: idempotencyKey,
        next_attempt_at: scheduledAtUtc,
        adapter_mode: 'mock_adapter',
      },
      { onConflict: 'idempotency_key' }
    )
    .select('id, state, idempotency_key, scheduled_at_utc, adapter_mode')
    .single();

  if (error) {
    return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  await supabase
    .from('content_revisions')
    .update({ status: 'SCHEDULED' })
    .eq('id', rev.id)
    .eq('workspace_id', customer.workspaceId);

  return NextResponse.json({ ok: true, job }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const body = await request.json().catch(() => null);
  const parsed = MutateJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'Tindakan tidak sah.' }, { status: 400 });
  }

  const { supabase, data: customer } = session;
  const { jobId, action } = parsed.data;

  const { data: job } = await supabase
    .from('publish_jobs')
    .select('id, state, attempts, max_attempts')
    .eq('id', jobId)
    .eq('workspace_id', customer.workspaceId)
    .maybeSingle();

  if (!job) {
    return NextResponse.json({ code: 'NOT_FOUND', message: 'Tugasan tidak ditemui.' }, { status: 404 });
  }

  if (action === 'cancel') {
    if (job.state === 'published') {
      return NextResponse.json({ code: 'ALREADY_PUBLISHED', message: 'Kandungan telah diterbitkan.' }, { status: 409 });
    }
    await supabase
      .from('publish_jobs')
      .update({ state: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', job.id);
    return NextResponse.json({ ok: true, state: 'cancelled' });
  }

  if (action === 'complete_manual') {
    if (job.state !== 'manual_required') {
      return NextResponse.json({ code: 'INVALID_STATE', message: 'Bukan tugasan manual.' }, { status: 400 });
    }
    // Marked manually completed (NEVER marked API-confirmed external_post_id)
    await supabase
      .from('publish_jobs')
      .update({
        manual_completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', job.id);
    return NextResponse.json({ ok: true, state: 'manual_required', manualCompleted: true });
  }

  // Safe retry: never blind-retry unknown_outcome without reconciliation
  if (job.state === 'unknown_outcome') {
    return NextResponse.json(
      {
        code: 'RECONCILIATION_REQUIRED',
        message: 'Status tidak pasti (UNKNOWN_OUTCOME). Sila semak platform terlebih dahulu sebelum cuba semula.',
      },
      { status: 409 }
    );
  }

  const backoffSec = computeRetryBackoffSeconds(job.attempts + 1);
  const nextAttempt = new Date(Date.now() + backoffSec * 1000).toISOString();

  await supabase
    .from('publish_jobs')
    .update({
      state: 'queued',
      next_attempt_at: nextAttempt,
      last_error_code: null,
      last_error_message: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', job.id);

  return NextResponse.json({ ok: true, state: 'queued', nextAttemptAt: nextAttempt });
}
