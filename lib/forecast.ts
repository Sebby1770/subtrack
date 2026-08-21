import { Cycle, Subscription, daysSince, isActiveSub, toMonthly } from './utils';

export type ChargeEvent = {
  sub: Subscription;
  date: string;
  amount: number;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;
const MAX_WALK = 600;

const pad2 = (n: number): string => String(n).padStart(2, '0');

export const toISODate = (year: number, month: number, day: number): string =>
  `${year}-${pad2(month)}-${pad2(day)}`;

export const parseISODate = (iso: string): { year: number; month: number; day: number } => {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return { year, month, day };
};

export const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

export const addUtcDays = (iso: string, days: number): string => {
  const { year, month, day } = parseISODate(iso);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
};

export const utcTodayISO = (now = new Date()): string => now.toISOString().slice(0, 10);

export const toYearly = (s: Pick<Subscription, 'price' | 'cycle'> & { status?: Subscription['status'] }): number =>
  toMonthly(s) * 12;

export const mrr = (subs: Array<Pick<Subscription, 'price' | 'cycle'> & { status?: Subscription['status'] }>): number =>
  subs.reduce((sum, s) => sum + toMonthly(s), 0);

export const arr = (subs: Array<Pick<Subscription, 'price' | 'cycle'> & { status?: Subscription['status'] }>): number =>
  mrr(subs) * 12;

/** MRR of active subscriptions whose last_used_date is older than `unusedDays`. */
export const cancelUnusedSavings = (
  subs: Array<Pick<Subscription, 'price' | 'cycle' | 'last_used_date'> & { status?: Subscription['status'] }>,
  unusedDays = 30
): number => mrr(subs.filter((s) => isActiveSub(s) && daysSince(s.last_used_date) > unusedDays));

/** Groups of subscriptions that share a name (case-insensitive), length > 1. */
export const duplicateNames = <T extends { name: string }>(subs: T[]): T[][] => {
  const byName = new Map<string, T[]>();
  for (const s of subs) {
    const key = s.name.toLowerCase();
    const group = byName.get(key);
    if (group) group.push(s);
    else byName.set(key, [s]);
  }
  return [...byName.values()].filter((g) => g.length > 1);
};

type MoneySub = Pick<Subscription, 'price' | 'cycle'> & { status?: Subscription['status'] };
type CategorizedSub = MoneySub & Pick<Subscription, 'category'>;

const categoryMrrMap = (subs: CategorizedSub[]): Map<string, number> => {
  const byCat = new Map<string, number>();
  for (const s of subs) {
    const value = toMonthly(s);
    if (value === 0) continue;
    const name = s.category || 'Other';
    byCat.set(name, (byCat.get(name) ?? 0) + value);
  }
  return byCat;
};

/**
 * Herfindahl–Hirschman index of active MRR: sum of squared category shares.
 * 0 if MRR is 0. Range ~0–1 (1 = a single category).
 */
export const herfindahl = (subs: CategorizedSub[]): number => {
  const total = mrr(subs);
  if (total === 0) return 0;
  let hhi = 0;
  for (const catMrr of categoryMrrMap(subs).values()) {
    const share = catMrr / total;
    hhi += share * share;
  }
  return hhi;
};

export type LargestCategory = { name: string; mrr: number; share: number };

/** Category with the largest active MRR, or null if MRR is 0. */
export const largestCategory = (subs: CategorizedSub[]): LargestCategory | null => {
  const total = mrr(subs);
  if (total === 0) return null;
  let name = '';
  let catMrr = 0;
  for (const [cat, value] of categoryMrrMap(subs)) {
    if (value > catMrr) {
      name = cat;
      catMrr = value;
    }
  }
  if (catMrr <= 0) return null;
  return { name, mrr: catMrr, share: catMrr / total };
};

export type BudgetGap = { budget: number; mrr: number; gap: number };

/** `gap` = MRR − budget (positive means over budget). */
export const budgetGap = (subs: MoneySub[], monthlyBudget: number): BudgetGap => {
  const current = mrr(subs);
  return { budget: monthlyBudget, mrr: current, gap: current - monthlyBudget };
};

/**
 * Advance one billing cycle using UTC civil dates.
 * Monthly/yearly days clamp to the last day of the target month
 * (e.g. 2026-01-31 → 2026-02-28). Walking from the clamped date
 * does not restore the original day (Feb 28 → Mar 28, not Mar 31).
 */
export const nextOccurrence = (fromISO: string, cycle: Cycle): string => {
  const { year, month, day } = parseISODate(fromISO);
  if (cycle === 'weekly') return addUtcDays(fromISO, 7);
  if (cycle === 'yearly') {
    const dim = daysInMonth(year + 1, month);
    return toISODate(year + 1, month, Math.min(day, dim));
  }
  let y = year;
  let m = month + 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  const dim = daysInMonth(y, m);
  return toISODate(y, m, Math.min(day, dim));
};

const byDateThenName = (a: ChargeEvent, b: ChargeEvent): number =>
  a.date.localeCompare(b.date) || a.sub.name.localeCompare(b.sub.name);

export const chargesInRange = (
  subs: Subscription[],
  startISO: string,
  endISO: string
): ChargeEvent[] => {
  const start = startISO.slice(0, 10);
  const end = endISO.slice(0, 10);
  if (start > end) return [];

  const events: ChargeEvent[] = [];
  for (const sub of subs) {
    if (!isActiveSub(sub)) continue;
    const seed = sub.next_charge_date;
    if (!seed || !ISO_DATE.test(seed)) continue;

    let date = seed.slice(0, 10);
    let steps = 0;
    while (date < start && steps < MAX_WALK) {
      date = nextOccurrence(date, sub.cycle);
      steps += 1;
    }
    while (date <= end && steps < MAX_WALK) {
      events.push({ sub, date, amount: sub.price });
      date = nextOccurrence(date, sub.cycle);
      steps += 1;
    }
  }

  return events.sort(byDateThenName);
};

export const upcomingCharges = (
  subs: Subscription[],
  withinDays = 30,
  fromISO?: string
): ChargeEvent[] => {
  const start = (fromISO ?? utcTodayISO()).slice(0, 10);
  return chargesInRange(subs, start, addUtcDays(start, withinDays));
};

/** Sum of `chargesInRange` for each UTC calendar month of `year`. Active only. */
export const cashflowByMonth = (subs: Subscription[], year: number): number[] => {
  const amounts: number[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const start = toISODate(year, month, 1);
    const end = toISODate(year, month, daysInMonth(year, month));
    amounts.push(chargesInRange(subs, start, end).reduce((sum, e) => sum + e.amount, 0));
  }
  return amounts;
};

/** Sunday-start month grid. `month` is 1-indexed. Empty cells are null. */
export const monthGrid = (year: number, month: number): (Date | null)[][] => {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const lastDay = daysInMonth(year, month);
  const cells: (Date | null)[] = [];

  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let d = 1; d <= lastDay; d += 1) {
    cells.push(new Date(Date.UTC(year, month - 1, d)));
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
};
