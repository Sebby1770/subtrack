import { createClient } from '@/lib/supabase/server';
import DashboardClient from '@/components/DashboardClient';
import type { Subscription } from '@/lib/utils';

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: subs } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user!.id);

  return <DashboardClient subs={(subs ?? []) as Subscription[]} />;
}
