import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import LandingClient from '@/components/LandingClient';
import SiteFooter from '@/components/SiteFooter';

export default async function Home() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');
  return (
    <>
      <LandingClient />
      <SiteFooter />
    </>
  );
}
