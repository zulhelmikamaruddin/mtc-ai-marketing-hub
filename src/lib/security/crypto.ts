import crypto from 'node:crypto';

/**
 * Server-Only AES-256-GCM Credential Encryption Helper.
 * Used to encrypt OAuth access/refresh tokens and Telegram bot tokens at rest.
 * NEVER import in client components.
 */

const ALGORITHM = 'aes-256-gcm';

function resolveKey(): Buffer {
  if (typeof window !== 'undefined') {
    throw new Error('SECURITY VIOLATION: crypto helper cannot run in browser.');
  }

  const raw = process.env.ENCRYPTION_KEY?.trim();
  if (raw && /^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('ENCRYPTION_KEY (64-char hex) is required in production.');
  }

  // Deterministic local dev/test key only (never used in production)
  return crypto.createHash('sha256').update('mtc-dev-local-encryption-key').digest();
}

export function encryptSecret(plaintext: string): string {
  const key = resolveKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(ciphertext: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Invalid encrypted secret format.');
  }
  const [, ivHex, tagHex, dataHex] = parts;
  const key = resolveKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
