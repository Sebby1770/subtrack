// Nightly Lambda: export every user's subscriptions, encrypt the blob with the
// same AES-256-GCM scheme the web app uses (lib/crypto.ts), and store it in S3.
// The bucket only ever holds ciphertext — a bucket leak reveals nothing.
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { createClient } from '@supabase/supabase-js';
import { createCipheriv, createHash, randomBytes } from 'crypto';

const s3 = new S3Client({});
const BUCKET = process.env.BACKUP_BUCKET!;

// Mirror of lib/crypto.ts encryptJson — kept in sync intentionally so a backup
// written here can be decrypted by the app and vice versa.
function encryptJson(data: unknown): string {
  const key = createHash('sha256').update(process.env.APP_ENCRYPTION_KEY!, 'utf8').digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const pt = Buffer.from(JSON.stringify(data), 'utf8');
  const ct = Buffer.concat([cipher.update(pt), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ct]).toString('base64');
}

export async function handler() {
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );

  const { data, error } = await supabase.from('subscriptions').select('*');
  if (error) throw error;

  const day = new Date().toISOString().split('T')[0];
  const blob = encryptJson({ exportedAt: new Date().toISOString(), subscriptions: data ?? [] });

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: `backups/${day}/subscriptions.enc`,
      Body: blob,
      ContentType: 'application/octet-stream',
    }),
  );

  return { backedUp: (data ?? []).length, key: `backups/${day}/subscriptions.enc` };
}
