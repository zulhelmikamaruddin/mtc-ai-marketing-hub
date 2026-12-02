import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireCustomerSession } from '@/lib/auth/guards';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  isWorkspaceProductStorageKey,
  validateProductImageBuffer,
} from '@/lib/media/product-images';

/**
 * POST /api/brand-profile/product-images
 * Uploads a single product reference image to private Supabase Storage (`brand-media`).
 * - Verifies authenticated customer session & workspace ownership first
 * - Server-side magic-byte & size (<= 5 MB) validation
 * - Tenant-isolated path: `<workspaceId>/products/<uuid>.<ext>`
 * - Uses server-only admin storage client after ownership check to avoid storage.objects RLS edge cases
 * - 0 AI Image Credits deducted (reference asset for AI Designer)
 */
export async function POST(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;
  const storageClient = createSupabaseAdminClient() ?? supabase;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json(
      { code: 'MISSING_FILE', message: 'Sila pilih fail gambar untuk dimuat naik.' },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const check = validateProductImageBuffer(bytes, file.type);

  if (!check.ok || !check.detectedMime || !check.ext) {
    return NextResponse.json(
      { code: 'INVALID_IMAGE', message: check.error || 'Fail gambar tidak sah.' },
      { status: 400 }
    );
  }

  const storageKey = `${customer.workspaceId}/products/${randomUUID()}.${check.ext}`;
  const buffer = Buffer.from(bytes);

  let { error: uploadErr } = await storageClient.storage
    .from('brand-media')
    .upload(storageKey, buffer, {
      contentType: check.detectedMime,
      upsert: false,
    });

  // If private bucket does not exist yet on target Supabase project, create it privately and retry once
  if (uploadErr && /bucket.*not.*found/i.test(uploadErr.message)) {
    await storageClient.storage.createBucket('brand-media', { public: false }).catch(() => null);
    const retry = await storageClient.storage
      .from('brand-media')
      .upload(storageKey, buffer, {
        contentType: check.detectedMime,
        upsert: false,
      });
    uploadErr = retry.error;
  }

  if (uploadErr) {
    return NextResponse.json(
      {
        code: 'STORAGE_UPLOAD_FAILED',
        message: `Gagal memuat naik gambar ke storan peribadi (${uploadErr.message}).`,
      },
      { status: 500 }
    );
  }

  // Record reference asset in brand_assets for AI Designer context (0 credits deducted)
  const { error: assetErr } = await supabase.from('brand_assets').insert({
    workspace_id: customer.workspaceId,
    asset_type: 'product',
    storage_key: storageKey,
    mime_type: check.detectedMime,
    size_bytes: bytes.length,
    alt_text: file.name.slice(0, 120),
    rights_note: 'Uploaded by workspace owner as product reference asset',
  });

  if (assetErr) {
    // Roll back storage file if DB asset insert fails so no orphaned files remain
    await storageClient.storage.from('brand-media').remove([storageKey]).catch(() => null);
    return NextResponse.json(
      { code: 'ASSET_DB_ERROR', message: `Gagal merekod aset imej (${assetErr.message}).` },
      { status: 500 }
    );
  }

  const { data: signedData, error: signErr } = await storageClient.storage
    .from('brand-media')
    .createSignedUrl(storageKey, 3600);

  if (signErr || !signedData?.signedUrl) {
    return NextResponse.json(
      {
        code: 'SIGNED_URL_FAILED',
        message: `Gambar berjaya disimpan tetapi gagal menjana Signed URL (${signErr?.message || 'unknown'}).`,
      },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      storageKey,
      previewUrl: signedData.signedUrl,
      mimeType: check.detectedMime,
      sizeBytes: bytes.length,
      aiImageCreditsDeducted: 0,
    },
    { status: 201 }
  );
}

/**
 * DELETE /api/brand-profile/product-images?storageKey=...
 * Removes an uploaded product reference image strictly within the authenticated customer's workspace.
 */
export async function DELETE(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;
  const storageClient = createSupabaseAdminClient() ?? supabase;
  const storageKey = request.nextUrl.searchParams.get('storageKey') || '';

  if (!isWorkspaceProductStorageKey(customer.workspaceId, storageKey)) {
    return NextResponse.json(
      { code: 'FORBIDDEN_STORAGE_KEY', message: 'Akses ditolak: fail bukan milik workspace anda.' },
      { status: 403 }
    );
  }

  const { error: delErr } = await storageClient.storage.from('brand-media').remove([storageKey]);
  if (delErr) {
    return NextResponse.json(
      { code: 'STORAGE_DELETE_FAILED', message: delErr.message },
      { status: 500 }
    );
  }

  await supabase
    .from('brand_assets')
    .delete()
    .eq('workspace_id', customer.workspaceId)
    .eq('storage_key', storageKey);

  return NextResponse.json({ ok: true, deleted: storageKey });
}
