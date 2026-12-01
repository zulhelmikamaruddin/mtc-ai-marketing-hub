import { NextRequest, NextResponse } from 'next/server';
import { requireCustomerSession } from '@/lib/auth/guards';
import {
  buildCustomerMarketingAnalytics,
  type MetricSnapshotRow,
  type PublishJobSummaryRow,
} from '@/lib/analytics/marketing-metrics';

export async function GET(req: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;
  const periodParam = req.nextUrl.searchParams.get('period');
  const period: 'daily' | 'weekly' | 'monthly' =
    periodParam === 'daily' || periodParam === 'monthly' ? periodParam : 'weekly';

  const days = period === 'daily' ? 1 : period === 'monthly' ? 30 : 7;
  const sinceIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const [{ data: snapshots }, { data: jobs }, { data: reports }] = await Promise.all([
    supabase
      .from('metric_snapshots')
      .select('publish_job_id, window_label, metric_name, metric_value, availability, captured_at')
      .eq('workspace_id', customer.workspaceId)
      .gte('captured_at', sinceIso)
      .order('captured_at', { ascending: false })
      .limit(200),
    supabase
      .from('publish_jobs')
      .select('id, state, published_at, social_accounts(provider, display_name)')
      .eq('workspace_id', customer.workspaceId)
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('reports')
      .select('id, period_type, period_start, period_end, payload, created_at')
      .eq('workspace_id', customer.workspaceId)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const jobMap = new Map<string, { platform: string; displayName: string }>();
  const normalizedJobs: PublishJobSummaryRow[] = (jobs || []).map((j) => {
    const acct = j.social_accounts as unknown as { provider?: string; display_name?: string } | null;
    const platform = acct?.provider || 'unknown';
    const displayName = acct?.display_name || 'Akaun Sosial';
    jobMap.set(j.id, { platform, displayName });
    return {
      id: j.id,
      platform,
      accountDisplayName: displayName,
      state: j.state,
      publishedAt: j.published_at,
    };
  });

  const normalizedSnapshots: MetricSnapshotRow[] = (snapshots || []).map((s) => {
    const meta = jobMap.get(s.publish_job_id);
    return {
      publishJobId: s.publish_job_id,
      platform: meta?.platform || 'unknown',
      accountDisplayName: meta?.displayName,
      windowLabel: s.window_label as '24h' | '7d' | 'daily',
      metricName: s.metric_name as MetricSnapshotRow['metricName'],
      metricValue: s.metric_value !== null ? Number(s.metric_value) : null,
      availability: s.availability as MetricSnapshotRow['availability'],
      capturedAt: s.captured_at,
    };
  });

  const summary = buildCustomerMarketingAnalytics(period, normalizedSnapshots, normalizedJobs);

  return NextResponse.json({
    ok: true,
    workspaceId: customer.workspaceId,
    analytics: summary,
    storedReports: reports || [],
  });
}
