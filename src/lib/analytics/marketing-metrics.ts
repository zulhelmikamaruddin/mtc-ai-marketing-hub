/**
 * MTC AI Marketing Hub — Phase 5 Customer Marketing Analytics Engine
 * Strict Truthfulness Rule:
 * - Return null / 'N/A' whenever platform metric data is unavailable or unsupported.
 * - Never fabricate views, reach, engagement, or followers.
 * - Explicitly label engagement rate denominator.
 */

export interface MetricSnapshotRow {
  publishJobId: string;
  platform: string;
  accountDisplayName?: string;
  windowLabel: '24h' | '7d' | 'daily';
  metricName: 'views' | 'impressions' | 'reach' | 'engagement' | 'followers';
  metricValue: number | null;
  availability: 'available' | 'unavailable' | 'unsupported';
  capturedAt: string;
}

export interface PublishJobSummaryRow {
  id: string;
  platform: string;
  accountDisplayName: string;
  state: string;
  publishedAt?: string | null;
}

export interface MarketingAnalyticsSummary {
  period: 'daily' | 'weekly' | 'monthly';
  dataSource: 'supabase_actual_snapshots' | 'no_live_metrics_yet';
  totals: {
    views: number | null;
    impressions: number | null;
    reach: number | null;
    engagement: number | null;
    followers: number | null;
    engagementRatePct: number | null;
    engagementDenominator: 'reach' | 'impressions' | 'N/A';
    publishedPosts: number;
    failedPosts: number;
  };
  byPlatform: Array<{
    platform: string;
    publishedPosts: number;
    failedPosts: number;
    views: number | null;
    reach: number | null;
    engagement: number | null;
    availabilityNote: string;
  }>;
  aiStaffContext: {
    analystSummary: string;
    strategistRecommendation: string;
  };
}

function sumNullableMetric(rows: MetricSnapshotRow[], name: MetricSnapshotRow['metricName']): number | null {
  const available = rows.filter(
    (r) => r.metricName === name && r.availability === 'available' && typeof r.metricValue === 'number'
  );
  if (available.length === 0) return null;
  return available.reduce((s, r) => s + Number(r.metricValue || 0), 0);
}

export function buildCustomerMarketingAnalytics(
  period: 'daily' | 'weekly' | 'monthly',
  snapshots: MetricSnapshotRow[],
  publishJobs: PublishJobSummaryRow[]
): MarketingAnalyticsSummary {
  const views = sumNullableMetric(snapshots, 'views');
  const impressions = sumNullableMetric(snapshots, 'impressions');
  const reach = sumNullableMetric(snapshots, 'reach');
  const engagement = sumNullableMetric(snapshots, 'engagement');
  const followers = sumNullableMetric(snapshots, 'followers');

  let engagementRatePct: number | null = null;
  let engagementDenominator: 'reach' | 'impressions' | 'N/A' = 'N/A';
  if (engagement !== null && reach !== null && reach > 0) {
    engagementRatePct = Number(((engagement / reach) * 100).toFixed(2));
    engagementDenominator = 'reach';
  } else if (engagement !== null && impressions !== null && impressions > 0) {
    engagementRatePct = Number(((engagement / impressions) * 100).toFixed(2));
    engagementDenominator = 'impressions';
  }

  const publishedPosts = publishJobs.filter((j) => j.state === 'published').length;
  const failedPosts = publishJobs.filter((j) => j.state === 'failed').length;

  const platforms = Array.from(
    new Set([...publishJobs.map((j) => j.platform), ...snapshots.map((s) => s.platform)])
  );

  const byPlatform = platforms.map((platform) => {
    const pJobs = publishJobs.filter((j) => j.platform === platform);
    const pSnaps = snapshots.filter((s) => s.platform === platform);
    const pViews = sumNullableMetric(pSnaps, 'views');
    const pReach = sumNullableMetric(pSnaps, 'reach');
    const pEng = sumNullableMetric(pSnaps, 'engagement');
    const hasAnyMetric = pViews !== null || pReach !== null || pEng !== null;

    return {
      platform,
      publishedPosts: pJobs.filter((j) => j.state === 'published').length,
      failedPosts: pJobs.filter((j) => j.state === 'failed').length,
      views: pViews,
      reach: pReach,
      engagement: pEng,
      availabilityNote: hasAnyMetric
        ? 'Metrik sebenar daripada snapshot platform'
        : 'N/A — Menunggu sambungan API rasmi & data penerbitan sebenar',
    };
  });

  const hasSnapshots = snapshots.some((s) => s.availability === 'available');

  const analystSummary = hasSnapshots
    ? `AI Analyst (${period}): ${publishedPosts} hantaran diterbitkan, ${failedPosts} gagal. Reach: ${reach ?? 'N/A'}, Engagement: ${engagement ?? 'N/A'} (${engagementRatePct !== null ? `${engagementRatePct}% berdasarkan ${engagementDenominator}` : 'Kadar N/A'}).`
    : `AI Analyst (${period}): ${publishedPosts} hantaran diterbitkan, ${failedPosts} gagal. Metrik tontonan/capaian/interaksi masih N/A kerana penerbitan langsung belum diaktifkan.`;

  const strategistRecommendation = hasSnapshots
    ? 'AI Strategist: Fokuskan eksperimen A/B pada platform dengan kadar interaksi tertinggi dan kekalkan 2 kitaran Master Content sehari (pagi & petang).'
    : 'AI Strategist: Lengkapkan Brand Intelligence Profile (14/14 unit) dan semak draf di Approval Center supaya data sebenar dapat dikumpul sebaik API sosial rasmi disambungkan.';

  return {
    period,
    dataSource: hasSnapshots ? 'supabase_actual_snapshots' : 'no_live_metrics_yet',
    totals: {
      views,
      impressions,
      reach,
      engagement,
      followers,
      engagementRatePct,
      engagementDenominator,
      publishedPosts,
      failedPosts,
    },
    byPlatform,
    aiStaffContext: {
      analystSummary,
      strategistRecommendation,
    },
  };
}
