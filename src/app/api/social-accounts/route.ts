import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireCustomerSession } from '@/lib/auth/guards';
import { PLAN_CATALOG } from '@/lib/entitlements/plans';
import { encryptSecret } from '@/lib/security/crypto';
import {
  checkTokenHealth,
  getProviderCapabilities,
  type SocialProvider,
} from '@/lib/connectors';

const ConnectAccountSchema = z.object({
  provider: z.enum([
    'threads',
    'facebook_page',
    'instagram_pro',
    'tiktok',
    'telegram_channel',
    'fb_personal_manual',
    'fb_group_manual',
  ]),
  externalAccountId: z.string().min(2).max(120),
  displayName: z.string().min(2).max(120),
  accessToken: z.string().min(6).max(2000).optional(),
  tokenExpiresInDays: z.number().int().min(1).max(365).optional().default(60),
});

const PatchAccountSchema = z.object({
  accountId: z.string().uuid(),
  action: z.enum(['disconnect', 'reconnect']),
  accessToken: z.string().min(6).max(2000).optional(),
  tokenExpiresInDays: z.number().int().min(1).max(365).optional().default(60),
});

export async function GET() {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;
  const plan = PLAN_CATALOG[customer.planCode];

  // NEVER select secret_ciphertext in list responses
  const { data: rows, error } = await supabase
    .from('social_accounts')
    .select(
      'id, provider, external_account_id, display_name, owner_consent_at, scopes, token_expires_at, status, timezone, capabilities, last_sync_at, created_at'
    )
    .eq('workspace_id', customer.workspaceId)
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  const accounts = (rows || []).map((r) => {
    const tokenHealth = checkTokenHealth(r.token_expires_at);
    const effectiveStatus =
      r.status === 'disconnected' || r.status === 'revoked'
        ? r.status
        : tokenHealth === 'expired'
          ? 'revoked'
          : tokenHealth;

    return {
      ...r,
      effectiveStatus,
      providerCapabilities: getProviderCapabilities(r.provider as SocialProvider),
    };
  });

  const activeCount = accounts.filter((a) => a.status !== 'disconnected').length;

  return NextResponse.json({
    ok: true,
    workspaceId: customer.workspaceId,
    planCode: customer.planCode,
    limit: plan.socialLimit,
    connectedCount: activeCount,
    accounts,
  });
}

export async function POST(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const body = await request.json().catch(() => null);
  const parsed = ConnectAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: 'VALIDATION_ERROR', message: 'Maklumat akaun sosial tidak sah.' },
      { status: 400 }
    );
  }

  const { supabase, data: customer } = session;
  const plan = PLAN_CATALOG[customer.planCode];

  // Enforce subscription social destination limit across all workspaces owned by this customer
  const { data: ownerWs } = await supabase
    .from('workspaces')
    .select('id')
    .eq('owner_id', customer.userId);
  const wsIds = (ownerWs || []).map((w) => w.id);

  const { count: currentActive } = await supabase
    .from('social_accounts')
    .select('id', { count: 'exact', head: true })
    .in('workspace_id', wsIds.length > 0 ? wsIds : [customer.workspaceId])
    .neq('status', 'disconnected');

  if ((currentActive ?? 0) >= plan.socialLimit) {
    return NextResponse.json(
      {
        code: 'SOCIAL_LIMIT_REACHED',
        message: `Had ${plan.socialLimit} akaun sosial untuk pelan ${plan.name} telah dicapai.`,
      },
      { status: 402 }
    );
  }

  const caps = getProviderCapabilities(parsed.data.provider);
  const encryptedToken = parsed.data.accessToken
    ? encryptSecret(parsed.data.accessToken)
    : null;
  const expiresAt = caps.isManualOnly
    ? null
    : new Date(Date.now() + parsed.data.tokenExpiresInDays * 24 * 60 * 60 * 1000).toISOString();

  const { data: created, error } = await supabase
    .from('social_accounts')
    .upsert(
      {
        workspace_id: customer.workspaceId,
        provider: parsed.data.provider,
        external_account_id: parsed.data.externalAccountId.trim(),
        display_name: parsed.data.displayName.trim(),
        owner_consent_at: new Date().toISOString(),
        scopes: caps.requiredScopes,
        secret_ciphertext: encryptedToken,
        token_expires_at: expiresAt,
        status: 'connected',
        capabilities: {
          supportsAutoPublish: caps.supportsAutoPublish,
          isManualOnly: caps.isManualOnly,
          supportedAspectRatios: caps.supportedAspectRatios,
        },
        last_sync_at: new Date().toISOString(),
      },
      { onConflict: 'workspace_id,provider,external_account_id' }
    )
    .select('id, provider, external_account_id, display_name, status, token_expires_at, scopes')
    .single();

  if (error) {
    return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, account: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const body = await request.json().catch(() => null);
  const parsed = PatchAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ code: 'VALIDATION_ERROR', message: 'Permintaan tidak sah.' }, { status: 400 });
  }

  const { supabase, data: customer } = session;
  const { accountId, action, accessToken, tokenExpiresInDays } = parsed.data;

  if (action === 'disconnect') {
    const { error } = await supabase
      .from('social_accounts')
      .update({
        status: 'disconnected',
        secret_ciphertext: null,
        token_expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', accountId)
      .eq('workspace_id', customer.workspaceId);

    if (error) {
      return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, status: 'disconnected' });
  }

  const expiresAt = new Date(Date.now() + tokenExpiresInDays * 24 * 60 * 60 * 1000).toISOString();
  const updateFields: Record<string, unknown> = {
    status: 'connected',
    token_expires_at: expiresAt,
    owner_consent_at: new Date().toISOString(),
    last_sync_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  if (accessToken) {
    updateFields.secret_ciphertext = encryptSecret(accessToken);
  }

  const { error } = await supabase
    .from('social_accounts')
    .update(updateFields)
    .eq('id', accountId)
    .eq('workspace_id', customer.workspaceId);

  if (error) {
    return NextResponse.json({ code: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, status: 'connected', tokenExpiresAt: expiresAt });
}
