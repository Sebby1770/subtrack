import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { autoCategorize } from '@/lib/utils';
import { withApi } from '@/lib/api';
import { cached, cacheInvalidate } from '@/lib/cache';
import { createSubscriptionSchema, formatZodError } from '@/lib/validation';
import { publishEvent } from '@/lib/events';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

// GET /api/subscriptions — list the caller's subscriptions (short-cached).
export const GET = withApi(
  async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { value, hit } = await cached(`subs:${user.id}`, 5_000, async () => {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    });

    return NextResponse.json(value, {
      headers: {
        'Cache-Control': 'private, max-age=5',
        'X-Cache': hit ? 'HIT' : 'MISS',
      },
    });
  },
  { rateLimit: { limit: 120, refillPerSec: 4 } },
);

// POST /api/subscriptions — create a subscription (validated).
export const POST = withApi(
  async (req) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => null);
    const parsed = createSubscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', fields: formatZodError(parsed.error) },
        { status: 400 },
      );
    }
    const { name, price, cycle, notes } = parsed.data;

    const nextCharge = new Date();
    nextCharge.setDate(
      nextCharge.getDate() + (cycle === 'weekly' ? 7 : cycle === 'yearly' ? 365 : 30),
    );

    const { data, error } = await supabase
      .from('subscriptions')
      .insert({
        user_id: user.id,
        name,
        price,
        cycle,
        category: autoCategorize(name),
        notes: notes ?? null,
        next_charge_date: nextCharge.toISOString().split('T')[0],
        last_used_date: new Date().toISOString().split('T')[0],
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Invalidate the list cache and emit a domain event for async consumers.
    cacheInvalidate(`subs:${user.id}`);
    await publishEvent('subscription.created', {
      subscriptionId: data.id,
      userId: user.id,
      category: data.category,
    });
    logger.info('subscription.created', { userId: user.id, subscriptionId: data.id });

    return NextResponse.json(data, { status: 201 });
  },
  { rateLimit: { limit: 30, refillPerSec: 1 } },
);
