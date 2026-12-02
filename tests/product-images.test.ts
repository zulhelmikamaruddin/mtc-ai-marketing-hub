import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateProductImageBuffer,
  parseStoredProductImageKeys,
  serializeProductImageKeys,
  isWorkspaceProductStorageKey,
  MAX_PRODUCT_IMAGE_BYTES,
} from '../src/lib/media/product-images.ts';

test('Product Image Upload: validates JPEG/PNG/WEBP magic bytes and rejects spoofed/oversized files', () => {
  // Valid PNG header
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const pngRes = validateProductImageBuffer(pngBytes, 'image/png');
  assert.equal(pngRes.ok, true);
  assert.equal(pngRes.detectedMime, 'image/png');
  assert.equal(pngRes.ext, 'png');

  // Valid JPEG header
  const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(validateProductImageBuffer(jpgBytes, 'image/jpeg').ok, true);

  // Valid WEBP header (RIFF....WEBP)
  const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  assert.equal(validateProductImageBuffer(webpBytes, 'image/webp').ok, true);

  // Spoofed text file claiming image/png -> rejected
  const spoofed = new TextEncoder().encode('<script>alert(1)</script>');
  assert.equal(validateProductImageBuffer(spoofed, 'image/png').ok, false);

  // Oversized (> 5 MB) -> rejected
  const oversized = new Uint8Array(MAX_PRODUCT_IMAGE_BYTES + 1);
  oversized.set([0xff, 0xd8, 0xff]);
  assert.equal(validateProductImageBuffer(oversized, 'image/jpeg').ok, false);
});

test('Product Image Upload: enforces max 3 images & strict workspace path isolation', () => {
  const serialized = serializeProductImageKeys([
    'ws-1/products/a.jpg',
    'ws-1/products/b.png',
    'ws-1/products/c.webp',
    'ws-1/products/d.jpg',
  ]);
  const parsed = parseStoredProductImageKeys(serialized);
  assert.equal(parsed.length, 3);

  assert.equal(isWorkspaceProductStorageKey('ws-1', 'ws-1/products/a.jpg'), true);
  assert.equal(isWorkspaceProductStorageKey('ws-1', 'ws-2/products/a.jpg'), false);
  assert.equal(isWorkspaceProductStorageKey('ws-1', 'ws-1/products/../secret.jpg'), false);
});
