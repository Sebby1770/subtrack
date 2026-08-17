import DashboardClient from '@/components/DashboardClient';
import { getAppSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const { subs, isDemo, profile } = await getAppSession();
  return (
    <DashboardClient
      subs={subs}
      isDemo={isDemo}
      budget={profile.monthly_budget}
      currency={profile.currency}
    />
  );
}
