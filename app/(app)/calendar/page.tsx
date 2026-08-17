import CalendarClient from '@/components/CalendarClient';
import { getAppSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function CalendarPage() {
  const { subs, isDemo, profile } = await getAppSession();
  return <CalendarClient initialSubs={subs} isDemo={isDemo} currency={profile.currency} />;
}
