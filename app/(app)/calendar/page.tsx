import { createClient } from '@/lib/supabase/server';
import CalendarClient from '@/components/CalendarClient';
import type { Subscription } from '@/lib/utils';

export default async function CalendarPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: subs } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user!.id);

  return <CalendarClient subs={(subs ?? []) as Subscription[]} />;
}
