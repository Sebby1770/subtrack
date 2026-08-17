import AnalyticsClient from '@/components/AnalyticsClient';
import { getAppSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function AnalyticsPage() {
  const { subs, isDemo, profile } = await getAppSession();
  return (
    <AnalyticsClient
      subs={subs}
      isPro={profile.is_pro}
      isDemo={isDemo}
      currency={profile.currency}
    />
  );
}
