/**
 * MTC AI Marketing Hub — Product Image Upload & Validation Helpers
 * - Max 3 images per product
 * - Supported: JPG, JPEG, PNG, WEBP (verified via magic bytes server-side)
 * - Max 5 MB per image
 * - Stored in private `brand-media` bucket under `<workspaceId>/products/<uuid>.<ext>`
 * - 0 AI Image Generation Credits deducted (reference assets for AI Designer)
 */

export const MAX_PRODUCT_IMAGES = 3;
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_PRODUCT_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export function detectImageMimeFromBytes(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateProductImageBuffer(
  bytes: Uint8Array,
  declaredMime: string
): { ok: boolean; detectedMime?: 'image/jpeg' | 'image/png' | 'image/webp'; ext?: string; error?: string } {
  if (!bytes || bytes.length === 0) {
    return { ok: false, error: 'Fail gambar kosong.' };
  }
  if (bytes.length > MAX_PRODUCT_IMAGE_BYTES) {
    return { ok: false, error: 'Saiz gambar melebihi had maksimum 5 MB.' };
  }
  if (declaredMime && !ALLOWED_PRODUCT_IMAGE_MIMES.has(declaredMime.toLowerCase())) {
    return { ok: false, error: 'Format fail tidak disokong. Hanya JPG, JPEG, PNG dan WEBP dibenarkan.' };
  }
  const detected = detectImageMimeFromBytes(bytes);
  if (!detected) {
    return { ok: false, error: 'Kandungan fail bukan imej JPG, PNG atau WEBP yang sah.' };
  }
  const ext = detected === 'image/png' ? 'png' : detected === 'image/webp' ? 'webp' : 'jpg';
  return { ok: true, detectedMime: detected, ext };
}

export function parseStoredProductImageKeys(raw: string | null | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(0, MAX_PRODUCT_IMAGES);
      }
    } catch {
      return [];
    }
  }
  return [trimmed];
}

export function serializeProductImageKeys(keys: string[]): string {
  const clean = keys.map((k) => k.trim()).filter(Boolean).slice(0, MAX_PRODUCT_IMAGES);
  if (clean.length === 0) return '';
  return JSON.stringify(clean);
}

export function isWorkspaceProductStorageKey(workspaceId: string, key: string): boolean {
  return key.startsWith(`${workspaceId}/products/`) && !key.includes('..');
}
