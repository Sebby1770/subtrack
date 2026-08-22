import { createClient } from '@/lib/supabase/server';
import AnalyticsClient from '@/components/AnalyticsClient';
import type { Subscription } from '@/lib/utils';

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [{ data: subs }, { data: profile }] = await Promise.all([
    supabase.from('subscriptions').select('*').eq('user_id', user!.id),
    supabase.from('profiles').select('is_pro').eq('id', user!.id).single(),
  ]);

  return <AnalyticsClient subs={(subs ?? []) as Subscription[]} isPro={profile?.is_pro ?? false} />;
}
