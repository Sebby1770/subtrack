import SubsClient from '@/components/SubsClient';
import { getAppSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function SubscriptionsPage() {
  const { subs, isDemo, profile } = await getAppSession();
  return <SubsClient initialSubs={subs} isDemo={isDemo} currency={profile.currency} />;
}
