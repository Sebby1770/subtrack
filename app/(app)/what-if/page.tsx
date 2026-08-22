import { createClient } from '@/lib/supabase/server';
import WhatIfClient from '@/components/WhatIfClient';
import type { Subscription } from '@/lib/utils';

export default async function WhatIfPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: subs } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user!.id);

  return <WhatIfClient subs={(subs ?? []) as Subscription[]} />;
}
