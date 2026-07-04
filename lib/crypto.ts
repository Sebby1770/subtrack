// Field/blob-level encryption with AES-256-GCM (authenticated).
//
// Supabase already encrypts data at rest; this adds application-layer
// encryption for exports and any sensitive free-text, so the plaintext never
// leaves this process. The key comes from APP_ENCRYPTION_KEY (any length — it's
// stretched to 32 bytes with SHA-256). Wire format: base64(iv[12] | tag[16] | ct).
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

function deriveKey(): Buffer | null {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (!raw) return null;
  return createHash('sha256').update(raw, 'utf8').digest();
}

export function isEncryptionConfigured(): boolean {
  return Boolean(process.env.APP_ENCRYPTION_KEY);
}

export function encryptJson(data: unknown): string {
  const key = deriveKey();
  if (!key) throw new Error('APP_ENCRYPTION_KEY is not set');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]).toString('base64');
}

export function decryptJson<T>(blob: string): T {
  const key = deriveKey();
  if (!key) throw new Error('APP_ENCRYPTION_KEY is not set');
  const buf = Buffer.from(blob, 'base64');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const ciphertext = buf.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(plaintext.toString('utf8')) as T;
}
