import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { withApi } from '@/lib/api';
import { cached } from '@/lib/cache';
import { toMonthly } from '@/lib/utils';

// Cached analytics roll-up. The heavy aggregation is memoised for 30s and the
// response carries stale-while-revalidate headers, so a CDN / caching proxy in
// front can serve most reads without touching the origin.
export const runtime = 'nodejs';

export const GET = withApi(
  async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { value, hit } = await cached(`analytics:${user.id}`, 30_000, async () => {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('price, cycle, category')
        .eq('user_id', user.id);
      if (error) throw new Error(error.message);
      const subs = data ?? [];
      const monthly = subs.reduce((sum: number, s) => sum + toMonthly(s), 0);
      const byCategory: Record<string, number> = {};
      for (const s of subs) byCategory[s.category] = (byCategory[s.category] ?? 0) + toMonthly(s);
      return { count: subs.length, monthly, yearly: monthly * 12, byCategory };
    });

    return NextResponse.json(value, {
      headers: {
        'Cache-Control': 'private, max-age=30, stale-while-revalidate=60',
        'X-Cache': hit ? 'HIT' : 'MISS',
      },
    });
  },
  { rateLimit: { limit: 60, refillPerSec: 2 } },
);
