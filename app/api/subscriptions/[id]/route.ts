import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { rateLimit, clientKey } from '@/lib/rate-limit';
import { cacheInvalidate } from '@/lib/cache';
import { updateSubscriptionSchema, formatZodError } from '@/lib/validation';
import { logger, newRequestId } from '@/lib/logger';

export const runtime = 'nodejs';

function limited(req: NextRequest) {
  const rl = rateLimit(`${req.method}:sub:${clientKey(req)}`, { limit: 60, refillPerSec: 2 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }
  return null;
}

// PATCH /api/subscriptions/:id — partial update (validated).
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const requestId = newRequestId();
  const capped = limited(req);
  if (capped) return capped;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = updateSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', fields: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from('subscriptions')
    .update(parsed.data)
    .eq('id', params.id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  cacheInvalidate(`subs:${user.id}`);
  logger.info('subscription.updated', { requestId, userId: user.id, subscriptionId: params.id });
  return NextResponse.json(data, { headers: { 'X-Request-Id': requestId } });
}

// DELETE /api/subscriptions/:id
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const requestId = newRequestId();
  const capped = limited(req);
  if (capped) return capped;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { error } = await supabase
    .from('subscriptions')
    .delete()
    .eq('id', params.id)
    .eq('user_id', user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  cacheInvalidate(`subs:${user.id}`);
  logger.info('subscription.deleted', { requestId, userId: user.id, subscriptionId: params.id });
  return NextResponse.json({ success: true }, { headers: { 'X-Request-Id': requestId } });
}
