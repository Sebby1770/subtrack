import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { withApi } from '@/lib/api';
import { toMonthly } from '@/lib/utils';
import { cached } from '@/lib/cache';
import { forecastWithMonths } from '@/lib/forecast';

// A single typed RPC endpoint that dispatches by `method` — the JSON-over-HTTP
// analogue of a gRPC service. The equivalent .proto contract lives in
// proto/subtrack.proto for a future gRPC transport.
interface RpcRequest {
  method: string;
  params?: Record<string, unknown>;
}

export const runtime = 'nodejs';

export const POST = withApi(
  async (req) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = (await req.json().catch(() => null)) as RpcRequest | null;
    if (!body || typeof body.method !== 'string') {
      return NextResponse.json({ error: 'Invalid RPC request: expected {method, params}' }, {
        status: 400,
      });
    }

    // Reuse the same cache key as GET /api/subscriptions — the caching proxy.
    const { value: subs, hit } = await cached(`subs:${user.id}`, 5_000, async () => {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id);
      if (error) throw new Error(error.message);
      return data ?? [];
    });

    switch (body.method) {
      case 'subscriptions.summary': {
        const monthly = subs.reduce((sum: number, s) => sum + toMonthly(s), 0);
        const byCategory: Record<string, number> = {};
        for (const s of subs) byCategory[s.category] = (byCategory[s.category] ?? 0) + toMonthly(s);
        return NextResponse.json({
          result: { count: subs.length, monthly, yearly: monthly * 12, byCategory, cacheHit: hit },
        });
      }
      case 'subscriptions.forecast': {
        const monthly = subs.reduce((sum: number, s) => sum + toMonthly(s), 0);
        // Baseline history = current monthly spend held flat; the forecaster
        // extrapolates the trend. See lib/forecast.ts for the TensorFlow path.
        const history = Array<number>(6).fill(monthly);
        return NextResponse.json({ result: forecastWithMonths(history, new Date(), 6) });
      }
      default:
        return NextResponse.json({ error: `Unknown method: ${body.method}` }, { status: 404 });
    }
  },
  { rateLimit: { limit: 60, refillPerSec: 2 } },
);
