// ============================================================================
// MTC AI Marketing Hub — Supabase Edge Function (RM0 Free-Tier Cron Trigger)
// File: supabase/functions/dispatch-due-posts/index.ts
// Triggered by Supabase pg_cron every 1–5 minutes; invokes Next.js /api/cron/publish
// with WORKER_SERVICE_TOKEN. Railway is optional fallback only.
// ============================================================================

// @ts-nocheck — Deno runtime (Supabase Edge Functions)
Deno.serve(async () => {
  const appUrl = Deno.env.get('APP_URL');
  const workerToken = Deno.env.get('WORKER_SERVICE_TOKEN');

  if (!appUrl || !workerToken) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Missing APP_URL or WORKER_SERVICE_TOKEN' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const res = await fetch(`${appUrl.replace(/\/$/, '')}/api/cron/publish`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-worker-token': workerToken,
    },
    body: JSON.stringify({ trigger: 'supabase_cron_edge' }),
  });

  const payload = await res.json().catch(() => ({ ok: false }));
  return new Response(JSON.stringify(payload), {
    status: res.status,
    headers: { 'Content-Type': 'application/json' },
  });
});
