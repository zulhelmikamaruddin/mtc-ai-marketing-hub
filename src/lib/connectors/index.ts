import crypto from 'node:crypto';

export type SocialProvider =
  | 'threads'
  | 'facebook_page'
  | 'instagram_pro'
  | 'tiktok'
  | 'telegram_channel'
  | 'fb_personal_manual'
  | 'fb_group_manual';

export interface ProviderCapabilities {
  provider: SocialProvider;
  displayName: string;
  supportsOAuth: boolean;
  supportsAutoPublish: boolean;
  isManualOnly: boolean;
  supportedAspectRatios: ('1:1' | '4:5' | '9:16' | '16:9')[];
  requiredScopes: string[];
  requiresAppReview: boolean;
  liveCredentialsConfigured: boolean;
}

export type PublishOutcomeType =
  | 'success'
  | 'transient_failure'
  | 'permanent_failure'
  | 'ambiguous'
  | 'unsupported';

export interface PublishAttemptResult {
  outcome: PublishOutcomeType;
  adapterMode: 'mock_adapter' | 'live_api';
  externalPostId?: string;
  errorCode?: string;
  errorMessage?: string;
  retryAfterSeconds?: number;
}

export function getProviderCapabilities(provider: SocialProvider): ProviderCapabilities {
  const hasMeta = Boolean(process.env.META_APP_ID && !process.env.META_APP_ID.includes('YOUR_'));
  const hasTikTok = Boolean(process.env.TIKTOK_CLIENT_KEY && !process.env.TIKTOK_CLIENT_KEY.includes('YOUR_'));

  const map: Record<SocialProvider, ProviderCapabilities> = {
    threads: {
      provider: 'threads',
      displayName: 'Threads Publishing API',
      supportsOAuth: true,
      supportsAutoPublish: true,
      isManualOnly: false,
      supportedAspectRatios: ['1:1', '4:5', '9:16', '16:9'],
      requiredScopes: ['threads_basic', 'threads_content_publish', 'threads_manage_insights'],
      requiresAppReview: true,
      liveCredentialsConfigured: hasMeta,
    },
    facebook_page: {
      provider: 'facebook_page',
      displayName: 'Facebook Page API',
      supportsOAuth: true,
      supportsAutoPublish: true,
      isManualOnly: false,
      supportedAspectRatios: ['1:1', '4:5', '16:9'],
      requiredScopes: ['pages_show_list', 'pages_manage_posts', 'pages_read_engagement'],
      requiresAppReview: true,
      liveCredentialsConfigured: hasMeta,
    },
    instagram_pro: {
      provider: 'instagram_pro',
      displayName: 'Instagram Professional API',
      supportsOAuth: true,
      supportsAutoPublish: true,
      isManualOnly: false,
      supportedAspectRatios: ['1:1', '4:5', '9:16'],
      requiredScopes: ['instagram_basic', 'instagram_content_publish', 'instagram_manage_insights'],
      requiresAppReview: true,
      liveCredentialsConfigured: hasMeta,
    },
    tiktok: {
      provider: 'tiktok',
      displayName: 'TikTok Business Content API',
      supportsOAuth: true,
      supportsAutoPublish: true,
      isManualOnly: false,
      supportedAspectRatios: ['9:16'],
      requiredScopes: ['user.info.basic', 'video.publish', 'video.upload'],
      requiresAppReview: true,
      liveCredentialsConfigured: hasTikTok,
    },
    telegram_channel: {
      provider: 'telegram_channel',
      displayName: 'Telegram Channel Bot API',
      supportsOAuth: false,
      supportsAutoPublish: true,
      isManualOnly: false,
      supportedAspectRatios: ['1:1', '4:5', '16:9'],
      requiredScopes: ['channel_admin_post_messages'],
      requiresAppReview: false,
      liveCredentialsConfigured: false,
    },
    fb_personal_manual: {
      provider: 'fb_personal_manual',
      displayName: 'Facebook Personal (Tugasan Manual)',
      supportsOAuth: false,
      supportsAutoPublish: false,
      isManualOnly: true,
      supportedAspectRatios: ['1:1', '4:5', '16:9'],
      requiredScopes: [],
      requiresAppReview: false,
      liveCredentialsConfigured: false,
    },
    fb_group_manual: {
      provider: 'fb_group_manual',
      displayName: 'Facebook Group (Tugasan Manual)',
      supportsOAuth: false,
      supportsAutoPublish: false,
      isManualOnly: true,
      supportedAspectRatios: ['1:1', '4:5', '16:9'],
      requiredScopes: [],
      requiresAppReview: false,
      liveCredentialsConfigured: false,
    },
  };

  return map[provider];
}

export function buildPublishIdempotencyKey(
  destinationId: string,
  revisionId: string,
  scheduledAtUtc: string
): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${destinationId}:${revisionId}:${scheduledAtUtc}`)
    .digest('hex')
    .slice(0, 20);
  return `idem_pub_${hash}`;
}

export function checkTokenHealth(
  tokenExpiresAt: string | null | undefined,
  nowMs: number = Date.now()
): 'connected' | 'expiring' | 'expired' {
  if (!tokenExpiresAt) return 'connected';
  const expMs = new Date(tokenExpiresAt).getTime();
  if (Number.isNaN(expMs)) return 'connected';
  if (expMs <= nowMs) return 'expired';
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  if (expMs - nowMs <= sevenDaysMs) return 'expiring';
  return 'connected';
}

export function computeRetryBackoffSeconds(
  attempt: number,
  retryAfterSeconds?: number
): number {
  if (retryAfterSeconds && retryAfterSeconds > 0) {
    return Math.min(3600, retryAfterSeconds);
  }
  // Controlled exponential backoff: attempt 1 -> 30s, attempt 2 -> 120s, attempt 3 -> 300s
  const schedule = [30, 120, 300];
  return schedule[Math.min(Math.max(0, attempt - 1), schedule.length - 1)];
}

export interface PublishEligibilityInput {
  globalEmergencyPause: boolean;
  workspaceLifecycleStatus: 'active' | 'suspended';
  revisionStatus: string;
  approvalDecision: string | null;
  approvalRevisionHash: string | null;
  currentRevisionHash: string;
  accountStatus: string;
  tokenExpiresAt: string | null;
  provider: SocialProvider;
}

/**
 * Strict pre-dispatch gate enforced immediately before any publishing call.
 */
export function verifyPublishEligibility(input: PublishEligibilityInput): {
  eligible: boolean;
  reasonCode?: string;
  message?: string;
} {
  if (input.globalEmergencyPause) {
    return {
      eligible: false,
      reasonCode: 'GLOBAL_EMERGENCY_PAUSE',
      message: 'Penghantaran disekat oleh Global Emergency Pause.',
    };
  }
  if (input.workspaceLifecycleStatus !== 'active') {
    return {
      eligible: false,
      reasonCode: 'WORKSPACE_SUSPENDED',
      message: 'Workspace digantung; penerbitan tidak dibenarkan.',
    };
  }
  const caps = getProviderCapabilities(input.provider);
  if (caps.isManualOnly) {
    return {
      eligible: false,
      reasonCode: 'MANUAL_TASK_ONLY',
      message: `${caps.displayName} hanya menyokong tugasan penerbitan manual.`,
    };
  }
  if (input.revisionStatus !== 'APPROVED' && input.revisionStatus !== 'SCHEDULED') {
    return {
      eligible: false,
      reasonCode: 'UNAPPROVED_REVISION',
      message: `Status semakan (${input.revisionStatus}) belum diluluskan oleh pemilik.`,
    };
  }
  if (input.approvalDecision !== 'approved') {
    return {
      eligible: false,
      reasonCode: 'MISSING_OWNER_APPROVAL',
      message: 'Kelulusan eksplisit Workspace Owner wajib sebelum penerbitan.',
    };
  }
  if (!input.approvalRevisionHash || input.approvalRevisionHash !== input.currentRevisionHash) {
    return {
      eligible: false,
      reasonCode: 'OUTDATED_APPROVAL_HASH',
      message: 'Kandungan telah disunting selepas kelulusan; kelulusan baharu diperlukan.',
    };
  }
  if (input.accountStatus === 'revoked' || input.accountStatus === 'disconnected') {
    return {
      eligible: false,
      reasonCode: 'ACCOUNT_DISCONNECTED',
      message: 'Akaun sosial terputus atau dibatalkan. Sila sambung semula.',
    };
  }
  if (checkTokenHealth(input.tokenExpiresAt) === 'expired') {
    return {
      eligible: false,
      reasonCode: 'TOKEN_EXPIRED',
      message: 'Token OAuth telah tamat tempoh. Sila sambung semula akaun.',
    };
  }
  return { eligible: true };
}

/**
 * Executes publishing through mock_adapter in Phase 3 (live public posting is strictly disabled
 * until owner supplies live credentials and explicitly authorizes live publishing).
 */
export async function dispatchToConnector(params: {
  provider: SocialProvider;
  idempotencyKey: string;
  caption: string;
  simulateOutcome?: PublishOutcomeType;
}): Promise<PublishAttemptResult> {
  const caps = getProviderCapabilities(params.provider);
  if (caps.isManualOnly) {
    return {
      outcome: 'unsupported',
      adapterMode: 'mock_adapter',
      errorCode: 'MANUAL_ONLY',
      errorMessage: 'Facebook Personal & Group kekal tugasan manual sahaja.',
    };
  }

  // Deterministic test hooks for failure / ambiguous reconciliation testing
  if (params.simulateOutcome === 'transient_failure') {
    return {
      outcome: 'transient_failure',
      adapterMode: 'mock_adapter',
      errorCode: 'PROVIDER_429',
      errorMessage: 'Simulasi rate limit penyedia (429).',
      retryAfterSeconds: 60,
    };
  }
  if (params.simulateOutcome === 'ambiguous') {
    return {
      outcome: 'ambiguous',
      adapterMode: 'mock_adapter',
      errorCode: 'PROVIDER_TIMEOUT',
      errorMessage: 'Masa tamat selepas penghantaran — perlukan rekonsiliasi sebelum cuba semula.',
    };
  }
  if (params.simulateOutcome === 'permanent_failure') {
    return {
      outcome: 'permanent_failure',
      adapterMode: 'mock_adapter',
      errorCode: 'OAUTH_401',
      errorMessage: 'Token OAuth tidak sah atau dibatalkan.',
    };
  }

  // Safe Phase 3 Mock Adapter (never posts publicly; clearly tagged mock_adapter)
  const mockExtId = `mock_${params.provider}_${params.idempotencyKey.slice(-8)}`;
  return {
    outcome: 'success',
    adapterMode: 'mock_adapter',
    externalPostId: mockExtId,
  };
}
