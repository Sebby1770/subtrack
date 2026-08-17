import { redirect } from 'next/navigation';
import LandingClient from '@/components/LandingClient';
import { getAppSession } from '@/lib/session';
import { hasSupabaseEnv } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const session = await getAppSession();
  if (session.isDemo || session.userId) redirect('/dashboard');
  return <LandingClient supabaseConfigured={hasSupabaseEnv()} />;
}
