import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { autoCategorize } from '@/lib/utils';
import type { Cycle, SubStatus } from '@/lib/utils';

const CYCLES: Cycle[] = ['weekly', 'monthly', 'yearly'];
const STATUSES: SubStatus[] = ['active', 'paused', 'canceled'];

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { name, price, cycle, category, next_charge_date, last_used_date, status, notes } = body;
  if (!name || price == null || !cycle) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  }
  if (!CYCLES.includes(cycle)) {
    return NextResponse.json({ error: 'Invalid cycle' }, { status: 400 });
  }
  if (status != null && status !== '' && !STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const parsedPrice = parseFloat(price);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    return NextResponse.json({ error: 'Invalid price' }, { status: 400 });
  }

  const nextCharge = new Date();
  nextCharge.setDate(nextCharge.getDate() + (cycle === 'weekly' ? 7 : cycle === 'yearly' ? 365 : 30));

  const { data, error } = await supabase
    .from('subscriptions')
    .insert({
      user_id: user.id,
      name,
      price: parsedPrice,
      cycle,
      category: category || autoCategorize(name),
      next_charge_date: next_charge_date || nextCharge.toISOString().split('T')[0],
      last_used_date: last_used_date || new Date().toISOString().split('T')[0],
      status: status || 'active',
      notes: notes ?? null,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
