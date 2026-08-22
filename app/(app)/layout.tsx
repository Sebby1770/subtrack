import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import AppShell from '@/components/AppShell';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/');

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_pro, email')
    .eq('id', user.id)
    .single();

  return (
    <AppShell isPro={profile?.is_pro ?? false} email={profile?.email ?? user.email!}>
      {children}
    </AppShell>
  );
}
