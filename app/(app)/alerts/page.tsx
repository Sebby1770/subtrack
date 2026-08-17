import AlertsClient from '@/components/AlertsClient';
import { getAppSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function AlertsPage() {
  const { subs, isDemo, profile } = await getAppSession();
  return (
    <AlertsClient
      subs={subs}
      isPro={profile.is_pro}
      isDemo={isDemo}
      budget={profile.monthly_budget}
      currency={profile.currency}
    />
  );
}
