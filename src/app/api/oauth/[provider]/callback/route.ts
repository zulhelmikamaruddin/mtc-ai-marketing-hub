import { NextResponse, type NextRequest } from 'next/server';
import { getProviderCapabilities, type SocialProvider } from '@/lib/connectors';

const ALLOWED_OAUTH_PROVIDERS = new Set<SocialProvider>([
  'threads',
  'facebook_page',
  'instagram_pro',
  'tiktok',
]);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  if (!ALLOWED_OAUTH_PROVIDERS.has(provider as SocialProvider)) {
    return NextResponse.json(
      { code: 'UNSUPPORTED_PROVIDER', message: `Penyedia OAuth "${provider}" tidak disokong.` },
      { status: 400 }
    );
  }

  const state = request.nextUrl.searchParams.get('state');
  const code = request.nextUrl.searchParams.get('code');
  const error = request.nextUrl.searchParams.get('error');

  if (error) {
    return NextResponse.json(
      { code: 'OAUTH_DENIED', message: `Kebenaran OAuth dibatalkan: ${error}` },
      { status: 400 }
    );
  }

  const caps = getProviderCapabilities(provider as SocialProvider);
  if (!caps.liveCredentialsConfigured) {
    return NextResponse.json({
      ok: false,
      code: 'OAUTH_CREDENTIALS_PENDING',
      provider,
      message:
        'Kredensial OAuth rasmi belum dikonfigurasi. Rujuk SOCIAL_API_SETUP_GUIDE.md untuk kelulusan aplikasi pembangun.',
      receivedState: Boolean(state),
      receivedCode: Boolean(code),
    });
  }

  return NextResponse.json({
    ok: true,
    provider,
    message: 'OAuth callback diterima; pertukaran token pelayan sedia diaktifkan selepas kelulusan pemilik.',
  });
}
