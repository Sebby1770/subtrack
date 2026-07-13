import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import AccountClient from '@/components/AccountClient';

export default async function AccountPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/');

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_pro, email')
    .eq('id', user.id)
    .single();

  return (
    <AccountClient
      email={profile?.email ?? user.email!}
      isPro={profile?.is_pro ?? false}
    />
  );
}
