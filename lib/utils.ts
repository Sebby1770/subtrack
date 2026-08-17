export type Cycle = 'weekly' | 'monthly' | 'yearly';
export type SubStatus = 'active' | 'paused' | 'cancelled';

export interface Subscription {
  id: string;
  user_id: string;
  name: string;
  price: number;
  cycle: Cycle;
  category: string;
  next_charge_date: string | null;
  last_used_date: string | null;
  created_at: string;
  status: SubStatus;
  notes: string | null;
  url: string | null;
  currency: string;
}

export const CATEGORIES = [
  'Entertainment',
  'Music',
  'Productivity',
  'AI',
  'News',
  'Storage',
  'Fitness',
  'Gaming',
  'Security',
  'Other',
] as const;

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'] as const;

export const toMonthly = (s: Pick<Subscription, 'price' | 'cycle'>): number => {
  if (s.cycle === 'yearly') return s.price / 12;
  if (s.cycle === 'weekly') return s.price * 4.33;
  return s.price;
};

export const fmt = (n: number, currency = 'USD'): string => {
  const code = currency || 'USD';
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).format(n);
  } catch {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
  }
};

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Entertainment: [
    'netflix',
    'hulu',
    'disney',
    'hbo',
    'prime video',
    'paramount',
    'peacock',
    'stan',
    'binge',
    'youtube premium',
    'max',
    'apple tv',
  ],
  Music: ['spotify', 'apple music', 'tidal', 'deezer', 'youtube music', 'soundcloud'],
  Productivity: [
    'notion',
    'adobe cc',
    'adobe',
    'figma',
    'slack',
    'linear',
    'asana',
    'microsoft',
    'office',
    'dropbox',
    'github',
    'canva',
    'grammarly',
  ],
  AI: [
    'chatgpt plus',
    'chatgpt',
    'claude',
    'midjourney',
    'openai',
    'anthropic',
    'perplexity',
    'cursor',
    'copilot',
    'grok build',
    'grok',
    'xai',
    'x.ai',
  ],
  News: ['nyt', 'times', 'wsj', 'economist', 'substack', 'medium', 'guardian'],
  Storage: ['icloud', 'google one', 'backblaze'],
  Fitness: ['peloton', 'strava', 'whoop', 'fitbit', 'gym', 'classpass', 'planet fitness'],
  Gaming: ['xbox', 'playstation', 'nintendo', 'steam', 'epic games'],
  Security: ['lastpass', '1password', 'nordvpn', 'expressvpn', 'bitwarden'],
};

export const autoCategorize = (name: string): string => {
  const n = name.toLowerCase();
  for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
    if (kws.some((k) => n.includes(k))) return cat;
  }
  return 'Other';
};

export const CATEGORY_COLORS: Record<string, string> = {
  Entertainment: '#0f172a',
  Music: '#475569',
  Productivity: '#64748b',
  AI: '#1e293b',
  News: '#94a3b8',
  Storage: '#334155',
  Fitness: '#0ea5e9',
  Gaming: '#7c3aed',
  Security: '#0f766e',
  Other: '#cbd5e1',
};

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export const daysBetween = (dateStr: string | null): number => {
  if (!dateStr) return 0;
  const target = parseISODate(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
};

export const daysSince = (dateStr: string | null): number => {
  if (!dateStr) return 0;
  const target = parseISODate(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
};

export const advanceChargeDate = (date: string, cycle: Cycle): string => {
  const d = parseISODate(date);
  if (cycle === 'weekly') d.setDate(d.getDate() + 7);
  else if (cycle === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return toISODate(d);
};

export const rewindChargeDate = (date: string, cycle: Cycle): string => {
  const d = parseISODate(date);
  if (cycle === 'weekly') d.setDate(d.getDate() - 7);
  else if (cycle === 'yearly') d.setFullYear(d.getFullYear() - 1);
  else d.setMonth(d.getMonth() - 1);
  return toISODate(d);
};

export function chargeDatesInMonth(
  nextChargeDate: string | null,
  cycle: Cycle,
  year: number,
  monthIndex: number
): string[] {
  if (!nextChargeDate) return [];
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const monthStart = toISODate(new Date(year, monthIndex, 1));
  const monthEnd = toISODate(new Date(year, monthIndex, lastDay));

  let cursor = nextChargeDate;
  let guard = 0;
  while (cursor > monthStart && guard++ < 800) {
    const prev = rewindChargeDate(cursor, cycle);
    if (prev >= cursor) break;
    cursor = prev;
  }

  const dates: string[] = [];
  guard = 0;
  while (cursor <= monthEnd && guard++ < 800) {
    if (cursor >= monthStart) dates.push(cursor);
    const next = advanceChargeDate(cursor, cycle);
    if (next <= cursor) break;
    cursor = next;
  }
  return dates;
}

export function isActive(s: Pick<Subscription, 'status'>): boolean {
  return (s.status || 'active') === 'active';
}

export function normalizeSubscription(raw: Partial<Subscription> & Pick<Subscription, 'id' | 'name' | 'price' | 'cycle'>): Subscription {
  return {
    user_id: raw.user_id ?? '',
    category: raw.category || 'Other',
    next_charge_date: raw.next_charge_date ?? null,
    last_used_date: raw.last_used_date ?? null,
    created_at: raw.created_at ?? new Date().toISOString(),
    status: raw.status || 'active',
    notes: raw.notes ?? null,
    url: raw.url ?? null,
    currency: raw.currency || 'USD',
    ...raw,
    price: Number(raw.price),
  };
}

export function projectMonthlySeries(monthly: number, from = new Date(), months = 12) {
  const out: { month: string; spend: number }[] = [];
  for (let i = 0; i < months; i++) {
    const d = new Date(from.getFullYear(), from.getMonth() + i, 1);
    out.push({
      month: d.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
      spend: +monthly.toFixed(2),
    });
  }
  return out;
}

export function historicalMonthlySeries(monthly: number, from = new Date(), months = 7) {
  const out: { month: string; spend: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(from.getFullYear(), from.getMonth() - i, 1);
    const factor = 0.88 + (months - 1 - i) * 0.02;
    out.push({
      month: d.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
      spend: +(monthly * factor).toFixed(2),
    });
  }
  return out;
}

export function defaultNextCharge(cycle: Cycle, from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  if (cycle === 'weekly') d.setDate(d.getDate() + 7);
  else if (cycle === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else d.setDate(d.getDate() + 30);
  return toISODate(d);
}
