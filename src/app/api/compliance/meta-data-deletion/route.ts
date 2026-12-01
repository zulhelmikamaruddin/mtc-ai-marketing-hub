import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Official Meta Platform Data Deletion Callback Endpoint
 * Required for Facebook Page, Instagram Professional, and Threads App Review.
 * Returns { url, confirmation_code } per Meta Platform Terms.
 */
export async function POST(req: NextRequest) {
  const contentType = req.headers.get('content-type') || '';
  let signedRequest = '';

  if (contentType.includes('application/json')) {
    const body = await req.json().catch(() => ({}));
    signedRequest = typeof body?.signed_request === 'string' ? body.signed_request : '';
  } else {
    const form = await req.formData().catch(() => null);
    const val = form?.get('signed_request');
    signedRequest = typeof val === 'string' ? val : '';
  }

  const confirmationCode = `MTC-DEL-${crypto
    .createHash('sha256')
    .update(`${signedRequest || 'meta-request'}:${Date.now()}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase()}`;

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/$/, '');

  return NextResponse.json({
    url: `${baseUrl}/data-deletion?code=${confirmationCode}`,
    confirmation_code: confirmationCode,
  });
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: 'meta-data-deletion-callback',
    method: 'POST',
  });
}
