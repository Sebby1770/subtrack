import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { validateSubscriptionPatch } from '@/lib/subscription-input';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, props: RouteContext) {
  const { id } = await props.params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Invalid subscription id.' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }
  const parsed = validateSubscriptionPatch(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const { data, error } = await supabase
    .from('subscriptions')
    .update(parsed.value)
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .maybeSingle();

  if (error) {
    console.error('Failed to update subscription:', error);
    return NextResponse.json({ error: 'Could not update the subscription.' }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: 'Subscription not found.' }, { status: 404 });
  return NextResponse.json(data);
}

export async function DELETE(_req: NextRequest, props: RouteContext) {
  const { id } = await props.params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Invalid subscription id.' }, { status: 400 });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await supabase
    .from('subscriptions')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id')
    .maybeSingle();

  if (error) {
    console.error('Failed to delete subscription:', error);
    return NextResponse.json({ error: 'Could not delete the subscription.' }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: 'Subscription not found.' }, { status: 404 });
  return NextResponse.json({ success: true });
}
