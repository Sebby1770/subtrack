export type Cycle = 'weekly' | 'monthly' | 'yearly';
export type SubStatus = 'active' | 'paused' | 'canceled';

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
  status?: SubStatus;
  notes?: string;
}

export const isActiveSub = (s: { status?: SubStatus }): boolean =>
  (s.status ?? 'active') === 'active';

export const toMonthly = (s: Pick<Subscription, 'price' | 'cycle'> & { status?: SubStatus }): number => {
  if (!isActiveSub(s)) return 0;
  if (s.cycle === 'yearly') return s.price / 12;
  if (s.cycle === 'weekly') return s.price * 4.33;
  return s.price;
};

export const fmt = (n: number): string => `$${n.toFixed(2)}`;

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Entertainment: ['netflix', 'hulu', 'disney', 'hbo', 'prime video', 'paramount', 'peacock', 'stan', 'binge'],
  Music: ['spotify', 'apple music', 'tidal', 'deezer', 'youtube music', 'soundcloud'],
  Productivity: ['notion', 'adobe', 'figma', 'slack', 'linear', 'asana', 'microsoft', 'office', 'dropbox'],
  AI: ['chatgpt', 'claude', 'midjourney', 'openai', 'anthropic', 'perplexity', 'cursor', 'copilot'],
  News: ['nyt', 'times', 'wsj', 'economist', 'substack', 'medium', 'guardian'],
  Storage: ['icloud', 'google one', 'backblaze'],
  Fitness: ['peloton', 'strava', 'whoop', 'fitbit', 'gym', 'classpass'],
  Gaming: ['xbox', 'playstation', 'nintendo', 'steam', 'epic games'],
  Developer: ['github', 'gitlab', 'vercel', 'netlify', 'heroku', 'digitalocean', 'aws', 'azure'],
  Education: ['coursera', 'udemy', 'skillshare', 'masterclass', 'duolingo'],
  Finance: ['xero', 'quickbooks', 'ynab', 'tradingview'],
  Utilities: ['mobile', 'internet', 'electricity', 'energy', 'vpn'],
  Health: ['headspace', 'calm', 'medibank', 'bupa'],
};

export const SUBSCRIPTION_CATEGORIES = [...Object.keys(CATEGORY_KEYWORDS), 'Other'] as const;

export const autoCategorize = (name: string): string => {
  const n = name.toLowerCase();
  for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
    if (kws.some(k => n.includes(k))) return cat;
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
  Developer: '#0284c7',
  Education: '#059669',
  Finance: '#16a34a',
  Utilities: '#d97706',
  Health: '#e11d48',
  Other: '#cbd5e1',
};

export const daysBetween = (dateStr: string | null): number => {
  if (!dateStr) return 0;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

export const daysSince = (dateStr: string | null): number => {
  if (!dateStr) return 0;
  const diff = Date.now() - new Date(dateStr).getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
};
