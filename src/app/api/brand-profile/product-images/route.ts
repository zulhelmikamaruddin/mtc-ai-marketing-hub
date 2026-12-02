import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireCustomerSession } from '@/lib/auth/guards';
import {
  isWorkspaceProductStorageKey,
  validateProductImageBuffer,
} from '@/lib/media/product-images';

/**
 * POST /api/brand-profile/product-images
 * Uploads a single product reference image to private Supabase Storage (`brand-media`).
 * - Server-side magic-byte & size (<= 5 MB) validation
 * - Tenant-isolated path: `<workspaceId>/products/<uuid>.<ext>`
 * - 0 AI Image Credits deducted (reference asset for AI Designer)
 */
export async function POST(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;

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

  const { error: uploadErr } = await supabase.storage
    .from('brand-media')
    .upload(storageKey, bytes, {
      contentType: check.detectedMime,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json(
      { code: 'STORAGE_UPLOAD_FAILED', message: `Gagal memuat naik gambar ke storan peribadi (${uploadErr.message}).` },
      { status: 500 }
    );
  }

  // Record reference asset in brand_assets for AI Designer context (0 credits deducted)
  await supabase.from('brand_assets').insert({
    workspace_id: customer.workspaceId,
    asset_type: 'product',
    storage_key: storageKey,
    mime_type: check.detectedMime,
    size_bytes: bytes.length,
    alt_text: file.name.slice(0, 120),
    rights_note: 'Uploaded by workspace owner as product reference asset',
  });

  const { data: signedData } = await supabase.storage
    .from('brand-media')
    .createSignedUrl(storageKey, 3600);

  return NextResponse.json(
    {
      ok: true,
      storageKey,
      previewUrl: signedData?.signedUrl || '',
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
  const storageKey = request.nextUrl.searchParams.get('storageKey') || '';

  if (!isWorkspaceProductStorageKey(customer.workspaceId, storageKey)) {
    return NextResponse.json(
      { code: 'FORBIDDEN_STORAGE_KEY', message: 'Akses ditolak: fail bukan milik workspace anda.' },
      { status: 403 }
    );
  }

  const { error: delErr } = await supabase.storage.from('brand-media').remove([storageKey]);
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
