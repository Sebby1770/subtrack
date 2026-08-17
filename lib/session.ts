import { cookies } from 'next/headers';
import { applyRollForwardAll } from './cashflow';
import { DEMO_COOKIE, DEMO_EMAIL, DEMO_PROFILE, DEMO_USER_ID, getSeedSubscriptions } from './demo';
import { hasSupabaseEnv } from './supabase/env';
import { createClient } from './supabase/server';
import { Subscription, normalizeSubscription } from './utils';

export type AppProfile = {
  email: string;
  is_pro: boolean;
  display_name: string | null;
  monthly_budget: number | null;
  currency: string;
};

export type AppSession = {
  isDemo: boolean;
  userId: string | null;
  profile: AppProfile;
  subs: Subscription[];
};

const GUEST_PROFILE: AppProfile = {
  email: '',
  is_pro: false,
  display_name: null,
  monthly_budget: null,
  currency: 'USD',
};

export async function getAppSession(): Promise<AppSession> {
  const store = cookies();
  if (store.get(DEMO_COOKIE)?.value === '1') {
    return {
      isDemo: true,
      userId: DEMO_USER_ID,
      profile: {
        email: DEMO_EMAIL,
        is_pro: true,
        display_name: DEMO_PROFILE.display_name,
        monthly_budget: DEMO_PROFILE.monthly_budget,
        currency: DEMO_PROFILE.currency,
      },
      subs: applyRollForwardAll(getSeedSubscriptions()),
    };
  }

  if (!hasSupabaseEnv()) {
    return { isDemo: false, userId: null, profile: GUEST_PROFILE, subs: [] };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { isDemo: false, userId: null, profile: GUEST_PROFILE, subs: [] };
  }

  const [{ data: profile }, { data: subs }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('subscriptions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
  ]);

  return {
    isDemo: false,
    userId: user.id,
    profile: {
      email: profile?.email ?? user.email ?? '',
      is_pro: profile?.is_pro ?? false,
      display_name: profile?.display_name ?? null,
      monthly_budget: profile?.monthly_budget ?? null,
      currency: profile?.currency ?? 'USD',
    },
    subs: applyRollForwardAll((subs ?? []).map((s: Subscription) => normalizeSubscription(s))),
  };
}
