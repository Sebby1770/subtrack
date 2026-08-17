import { applyRollForward } from './cashflow';
import {
  Subscription,
  autoCategorize,
  normalizeSubscription,
  toISODate,
} from './utils';

export const DEMO_COOKIE = 'subtrack_demo';
export const DEMO_STORAGE_KEY = 'subtrack_demo_subs';
export const DEMO_PROFILE_KEY = 'subtrack_demo_profile';
export const DEMO_USER_ID = 'demo-user';
export const DEMO_EMAIL = 'demo@subtrack.app';

export type DemoProfile = {
  email: string;
  is_pro: boolean;
  display_name: string;
  monthly_budget: number | null;
  currency: string;
};

export const DEMO_PROFILE: DemoProfile = {
  email: DEMO_EMAIL,
  is_pro: true,
  display_name: 'Alex Demo',
  monthly_budget: 80,
  currency: 'USD',
};

export function isoOffset(days: number, from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return toISODate(d);
}

export function getSeedSubscriptions(from = new Date()): Subscription[] {
  const seed: Array<Partial<Subscription> & Pick<Subscription, 'id' | 'name' | 'price' | 'cycle'>> = [
    {
      id: 'demo-netflix',
      name: 'Netflix',
      price: 15.99,
      cycle: 'monthly',
      category: 'Entertainment',
      next_charge_date: isoOffset(12, from),
      last_used_date: isoOffset(-2, from),
      created_at: isoOffset(-210, from),
      notes: 'Family plan — consider ads tier',
      url: 'https://www.netflix.com/cancelplan',
    },
    {
      id: 'demo-netflix-extra',
      name: 'Netflix',
      price: 6.99,
      cycle: 'monthly',
      category: 'Entertainment',
      next_charge_date: isoOffset(-25, from),
      last_used_date: isoOffset(-8, from),
      created_at: isoOffset(-80, from),
      notes: 'Old ads-tier account',
      url: 'https://www.netflix.com/cancelplan',
    },
    {
      id: 'demo-hulu',
      name: 'Hulu',
      price: 17.99,
      cycle: 'monthly',
      category: 'Entertainment',
      next_charge_date: isoOffset(18, from),
      last_used_date: isoOffset(-6, from),
      created_at: isoOffset(-140, from),
      notes: 'Overlaps with Netflix',
      url: 'https://secure.hulu.com/account',
    },
    {
      id: 'demo-spotify',
      name: 'Spotify',
      price: 11.99,
      cycle: 'monthly',
      category: 'Music',
      next_charge_date: isoOffset(3, from),
      last_used_date: isoOffset(-1, from),
      created_at: isoOffset(-400, from),
      url: 'https://www.spotify.com/account',
    },
    {
      id: 'demo-chatgpt',
      name: 'ChatGPT Plus',
      price: 20,
      cycle: 'monthly',
      category: 'AI',
      next_charge_date: isoOffset(21, from),
      last_used_date: isoOffset(0, from),
      created_at: isoOffset(-90, from),
      url: 'https://chatgpt.com/#settings',
    },
    {
      id: 'demo-icloud',
      name: 'iCloud+',
      price: 2.99,
      cycle: 'monthly',
      category: 'Storage',
      next_charge_date: isoOffset(9, from),
      last_used_date: isoOffset(-3, from),
      created_at: isoOffset(-500, from),
    },
    {
      id: 'demo-gym',
      name: 'Planet Fitness',
      price: 24.99,
      cycle: 'monthly',
      category: 'Fitness',
      next_charge_date: isoOffset(22, from),
      last_used_date: isoOffset(-67, from),
      created_at: isoOffset(-180, from),
      notes: 'Has not been used in months',
      url: 'https://www.planetfitness.com',
    },
    {
      id: 'demo-youtube',
      name: 'YouTube Premium',
      price: 13.99,
      cycle: 'monthly',
      category: 'Entertainment',
      next_charge_date: isoOffset(5, from),
      last_used_date: isoOffset(-4, from),
      created_at: isoOffset(-60, from),
      url: 'https://www.youtube.com/paid_memberships',
    },
    {
      id: 'demo-adobe',
      name: 'Adobe CC',
      price: 59.99,
      cycle: 'monthly',
      category: 'Productivity',
      next_charge_date: isoOffset(40, from),
      last_used_date: isoOffset(-20, from),
      created_at: isoOffset(-300, from),
      status: 'paused',
      notes: 'Paused while between projects',
      url: 'https://account.adobe.com',
    },
  ];

  return seed.map((row) =>
    normalizeSubscription({
      user_id: DEMO_USER_ID,
      currency: 'USD',
      status: row.status || 'active',
      category: row.category || autoCategorize(row.name),
      ...row,
    })
  );
}

export function getSeedProfile(): DemoProfile {
  return { ...DEMO_PROFILE };
}

export function readDemoCookie(cookieHeader?: string | null): boolean {
  const source =
    cookieHeader ?? (typeof document === 'undefined' ? '' : document.cookie);
  return source.split(';').some((part) => part.trim() === `${DEMO_COOKIE}=1`);
}

export function writeDemoCookie() {
  if (typeof document === 'undefined') return;
  document.cookie = `${DEMO_COOKIE}=1; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax`;
}

export function clearDemoCookie() {
  if (typeof document === 'undefined') return;
  document.cookie = `${DEMO_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

function normalizeDemoSub(s: Subscription): Subscription {
  return normalizeSubscription({
    ...s,
    id: s.id,
    name: s.name,
    price: Number(s.price),
    cycle: s.cycle,
  });
}

function rollDemoSubs(subs: Subscription[], persist: boolean): Subscription[] {
  const today = new Date();
  const rolled = subs.map((s) => applyRollForward(s, today));
  if (!persist || typeof window === 'undefined') return rolled;
  const changed = rolled.some((s, i) => s.next_charge_date !== subs[i]?.next_charge_date);
  if (changed) localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(rolled));
  return rolled;
}

export function loadDemoSubs(): Subscription[] {
  if (typeof window === 'undefined') return rollDemoSubs(getSeedSubscriptions(), false);
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Subscription[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return rollDemoSubs(parsed.map(normalizeDemoSub), true);
      }
    }
  } catch {
    // fall through to seed
  }
  const rolled = rollDemoSubs(getSeedSubscriptions(), false);
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(rolled));
  return rolled;
}

export function saveDemoSubs(subs: Subscription[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(subs));
}

export function loadDemoProfile(): DemoProfile {
  if (typeof window === 'undefined') return getSeedProfile();
  try {
    const raw = localStorage.getItem(DEMO_PROFILE_KEY);
    if (raw) {
      return { ...DEMO_PROFILE, ...JSON.parse(raw), is_pro: true, email: DEMO_EMAIL };
    }
  } catch {
    // ignore
  }
  return getSeedProfile();
}

export function saveDemoProfile(profile: Partial<DemoProfile>) {
  if (typeof window === 'undefined') return;
  const next = { ...loadDemoProfile(), ...profile, is_pro: true, email: DEMO_EMAIL };
  localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(next));
  return next;
}

export function exitDemo() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(DEMO_STORAGE_KEY);
    localStorage.removeItem(DEMO_PROFILE_KEY);
  }
  clearDemoCookie();
  window.location.href = '/';
}

export function enterDemo() {
  writeDemoCookie();
  if (typeof window !== 'undefined' && !localStorage.getItem(DEMO_STORAGE_KEY)) {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(rollDemoSubs(getSeedSubscriptions(), false)));
  }
  window.location.href = '/dashboard';
}
