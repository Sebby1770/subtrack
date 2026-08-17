import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { getAppSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getAppSession();
  if (!session.isDemo && !session.userId) redirect('/');

  return (
    <AppShell
      isPro={session.profile.is_pro}
      email={session.profile.email}
      isDemo={session.isDemo}
      profile={session.profile}
    >
      {children}
    </AppShell>
  );
}
