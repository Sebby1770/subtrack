import SettingsClient from '@/components/SettingsClient';
import { getAppSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const { isDemo, profile } = await getAppSession();
  return <SettingsClient isDemo={isDemo} profile={profile} isPro={profile.is_pro} />;
}
