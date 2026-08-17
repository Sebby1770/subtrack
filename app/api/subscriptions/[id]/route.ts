import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { hasSupabaseEnv } from '@/lib/supabase/env';
import { todayISO } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const ALLOWED = [
  'name',
  'price',
  'cycle',
  'category',
  'next_charge_date',
  'last_used_date',
  'status',
  'notes',
  'url',
  'currency',
] as const;

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!hasSupabaseEnv()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const patch: Record<string, unknown> = {};
  for (const key of ALLOWED) {
    if (body[key] !== undefined) {
      patch[key] = key === 'price' ? parseFloat(body[key]) : body[key];
    }
  }
  if (body.mark_used) {
    patch.last_used_date = todayISO();
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('subscriptions')
    .update(patch)
    .eq('id', params.id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!hasSupabaseEnv()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { error } = await supabase.from('subscriptions').delete().eq('id', params.id).eq('user_id', user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
