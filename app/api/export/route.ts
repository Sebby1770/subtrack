import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { withApi } from '@/lib/api';
import { encryptJson, isEncryptionConfigured } from '@/lib/crypto';

// Data export. `?encrypted=1` returns an AES-256-GCM blob (see lib/crypto.ts) —
// the same envelope a scheduled Lambda would push to S3 for off-site backups.
export const runtime = 'nodejs';

export const GET = withApi(
  async (req) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', user.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const payload = { user: user.id, exportedAt: new Date().toISOString(), subscriptions: data };

    if (new URL(req.url).searchParams.get('encrypted') === '1') {
      if (!isEncryptionConfigured()) {
        return NextResponse.json(
          { error: 'Encryption not configured — set APP_ENCRYPTION_KEY' },
          { status: 501 },
        );
      }
      return new NextResponse(encryptJson(payload), {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': 'attachment; filename="subtrack-export.enc"',
        },
      });
    }

    return NextResponse.json(payload, {
      headers: { 'Content-Disposition': 'attachment; filename="subtrack-export.json"' },
    });
  },
  { rateLimit: { limit: 10, refillPerSec: 0.2 } },
);
