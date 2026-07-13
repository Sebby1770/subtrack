import { NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { withApi } from '@/lib/api';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/account — GDPR data export. Returns everything we hold about the
// caller as a downloadable JSON file.
export const GET = withApi(
  async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const [{ data: profile }, { data: subscriptions }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('subscriptions').select('*').eq('user_id', user.id),
    ]);

    const payload = {
      exported_at: new Date().toISOString(),
      account: { id: user.id, email: user.email, created_at: user.created_at },
      profile: profile ?? null,
      subscriptions: subscriptions ?? [],
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': 'attachment; filename="subtrack-export.json"',
        'Cache-Control': 'no-store',
      },
    });
  },
  { rateLimit: { limit: 10, refillPerSec: 0.2 } },
);

// DELETE /api/account — GDPR erasure. Permanently deletes the caller's data and
// their auth user. Requires an explicit confirmation in the body to prevent
// accidental or CSRF-style deletion.
export const DELETE = withApi(
  async (req) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = (await req.json().catch(() => null)) as { confirm?: string } | null;
    if (body?.confirm !== 'DELETE') {
      return NextResponse.json(
        { error: 'Confirmation required: send { "confirm": "DELETE" }.' },
        { status: 400 },
      );
    }

    // Service role bypasses RLS so we can remove the rows and the auth user.
    const admin = createServiceClient();
    await admin.from('subscriptions').delete().eq('user_id', user.id);
    await admin.from('profiles').delete().eq('id', user.id);
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      logger.error('account.delete_failed', { userId: user.id, error: error.message });
      return NextResponse.json({ error: 'Could not delete account' }, { status: 500 });
    }

    // Invalidate the caller's session cookies on the way out.
    await supabase.auth.signOut();
    logger.info('account.deleted', { userId: user.id });
    return NextResponse.json({ deleted: true });
  },
  { rateLimit: { limit: 5, refillPerSec: 0.1 } },
);
