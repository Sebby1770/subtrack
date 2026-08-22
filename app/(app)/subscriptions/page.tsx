import { createClient } from '@/lib/supabase/server';
import SubsClient from '@/components/SubsClient';
import type { Subscription } from '@/lib/utils';

export default async function SubscriptionsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: subs } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false });

  return <SubsClient initialSubs={(subs ?? []) as Subscription[]} />;
}
