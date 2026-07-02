import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Readiness probe — verifies the database is reachable before the LB sends
// traffic. Returns 503 when a dependency is down so orchestrators hold back.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = createClient();
    // Cheap round-trip: HEAD count. RLS may yield 0 rows for anon — we only
    // care that the database answered without a transport/config error.
    const { error } = await supabase
      .from('subscriptions')
      .select('id', { count: 'exact', head: true });
    if (error) throw new Error(error.message);
    return NextResponse.json({ status: 'ready' });
  } catch (err) {
    return NextResponse.json(
      { status: 'not-ready', error: err instanceof Error ? err.message : 'unknown' },
      { status: 503 },
    );
  }
}
