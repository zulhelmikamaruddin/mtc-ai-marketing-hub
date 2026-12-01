import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  computeRetryBackoffSeconds,
  dispatchToConnector,
  type SocialProvider,
} from '@/lib/connectors';

/**
 * Event-Driven Publishing Dispatcher (invoked by Supabase Cron / Edge Function).
 * Protected by WORKER_SERVICE_TOKEN. Target RM0/month on Supabase Free tier.
 */
export async function POST(request: NextRequest) {
  const expectedToken = process.env.WORKER_SERVICE_TOKEN;
  const providedToken = request.headers.get('x-worker-token');

  if (!expectedToken || expectedToken.includes('YOUR_') || providedToken !== expectedToken) {
    return NextResponse.json(
      { code: 'UNAUTHORIZED_WORKER', message: 'Token perkhidmatan worker tidak sah.' },
      { status: 401 }
    );
  }

  const adminDb = createSupabaseAdminClient();
  if (!adminDb) {
    return NextResponse.json(
      { code: 'ADMIN_DB_NOT_CONFIGURED', message: 'SUPABASE_SERVICE_ROLE_KEY diperlukan untuk worker.' },
      { status: 503 }
    );
  }

  // 1. Check Global Emergency Pause
  const { data: pauseSetting } = await adminDb
    .from('system_settings')
    .select('value')
    .eq('key', 'emergency_global_pause')
    .maybeSingle();

  const isGlobalPaused = Boolean((pauseSetting?.value as { enabled?: boolean } | null)?.enabled);
  if (isGlobalPaused) {
    return NextResponse.json({
      ok: true,
      paused: true,
      processed: 0,
      message: 'Global Emergency Pause aktif — tiada tugasan baharu dihantar.',
    });
  }

  // 2. Atomically claim due eligible jobs using FOR UPDATE SKIP LOCKED
  const { data: claimed, error: claimErr } = await adminDb.rpc('claim_due_publish_jobs', {
    p_limit: 10,
    p_lease_seconds: 120,
  });

  if (claimErr) {
    return NextResponse.json({ code: 'CLAIM_ERROR', message: claimErr.message }, { status: 500 });
  }

  const jobs = (claimed || []) as {
    job_id: string;
    workspace_id: string;
    revision_id: string;
    destination_id: string;
    idempotency_key: string;
    attempts: number;
    max_attempts: number;
  }[];

  let publishedCount = 0;
  let failedCount = 0;

  for (const job of jobs) {
    const [{ data: acc }, { data: rev }] = await Promise.all([
      adminDb
        .from('social_accounts')
        .select('provider, status, token_expires_at')
        .eq('id', job.destination_id)
        .single(),
      adminDb
        .from('content_revisions')
        .select('caption')
        .eq('id', job.revision_id)
        .single(),
    ]);

    if (!acc || !rev) continue;

    const result = await dispatchToConnector({
      provider: acc.provider as SocialProvider,
      idempotencyKey: job.idempotency_key,
      caption: rev.caption,
    });

    if (result.outcome === 'success') {
      publishedCount++;
      await adminDb
        .from('publish_jobs')
        .update({
          state: 'published',
          adapter_mode: result.adapterMode,
          external_post_id: result.externalPostId,
          published_at: new Date().toISOString(),
          lease_until: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', job.job_id);
    } else if (result.outcome === 'ambiguous') {
      failedCount++;
      await adminDb
        .from('publish_jobs')
        .update({
          state: 'unknown_outcome',
          last_error_code: result.errorCode,
          last_error_message: result.errorMessage,
          lease_until: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', job.job_id);
    } else if (result.outcome === 'transient_failure' && job.attempts < job.max_attempts) {
      failedCount++;
      const backoff = computeRetryBackoffSeconds(job.attempts, result.retryAfterSeconds);
      await adminDb
        .from('publish_jobs')
        .update({
          state: 'queued',
          next_attempt_at: new Date(Date.now() + backoff * 1000).toISOString(),
          last_error_code: result.errorCode,
          last_error_message: result.errorMessage,
          lease_until: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', job.job_id);
    } else {
      failedCount++;
      await adminDb
        .from('publish_jobs')
        .update({
          state: 'failed',
          last_error_code: result.errorCode,
          last_error_message: result.errorMessage,
          lease_until: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', job.job_id);

      await adminDb.from('social_api_error_logs').insert({
        workspace_id: job.workspace_id,
        social_account_id: job.destination_id,
        publish_job_id: job.job_id,
        provider: acc.provider,
        error_code: result.errorCode || 'PUBLISH_FAILED',
        error_message: result.errorMessage || 'Penerbitan gagal.',
        is_transient: result.outcome === 'transient_failure',
      });
    }
  }

  return NextResponse.json({
    ok: true,
    paused: false,
    claimed: jobs.length,
    published: publishedCount,
    failed: failedCount,
    adapterMode: 'mock_adapter',
  });
}
