import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { autoCategorize } from '@/lib/utils';

export async function GET() {
  const supabase = createClient();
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
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { name, price, cycle } = await req.json();
  if (!name || !price || !cycle) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  }

  // Default next charge to 30 days out
  const nextCharge = new Date();
  nextCharge.setDate(nextCharge.getDate() + (cycle === 'weekly' ? 7 : cycle === 'yearly' ? 365 : 30));

  const { data, error } = await supabase
    .from('subscriptions')
    .insert({
      user_id: user.id,
      name,
      price: parseFloat(price),
      cycle,
      category: autoCategorize(name),
      next_charge_date: nextCharge.toISOString().split('T')[0],
      last_used_date: new Date().toISOString().split('T')[0],
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
