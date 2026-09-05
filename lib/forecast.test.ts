import { describe, expect, it } from 'vitest';
import {
  addUtcDays,
  arr,
  budgetGap,
  cancelUnusedSavings,
  cashflowByMonth,
  chargesInRange,
  collisionDays,
  cycleMix,
  duplicateNames,
  herfindahl,
  largestCategory,
  monthGrid,
  mrr,
  nextBigCharge,
  nextOccurrence,
  pauseTopSavings,
  pausedMrr,
  peakMonth,
  quietestMonth,
  rollingCashflow,
  stackRank,
  toYearly,
  upcomingCharges,
  upcomingTotal,
  weeklyBurn,
  categoryRank,
} from './forecast';
import { Subscription, toMonthly } from './utils';

const sub = (over: Partial<Subscription> & Pick<Subscription, 'name' | 'price' | 'cycle'>): Subscription => ({
  id: over.id ?? over.name,
  user_id: 'u1',
  category: over.category ?? 'Other',
  next_charge_date: over.next_charge_date ?? null,
  last_used_date: over.last_used_date ?? null,
  created_at: '2026-01-01T00:00:00.000Z',
  ...over,
});

describe('toMonthly / toYearly / mrr / arr', () => {
  it('converts yearly 120 to monthly 10', () => {
    expect(toMonthly(sub({ name: 'Annual', price: 120, cycle: 'yearly' }))).toBe(10);
    expect(toYearly(sub({ name: 'Annual', price: 120, cycle: 'yearly' }))).toBe(120);
  });

  it('treats paused and canceled as 0 monthly and excludes them from MRR', () => {
    const active = sub({ name: 'Active', price: 10, cycle: 'monthly' });
    const paused = sub({ name: 'Paused', price: 50, cycle: 'monthly', status: 'paused' });
    const canceled = sub({ name: 'Canceled', price: 80, cycle: 'yearly', status: 'canceled' });

    expect(toMonthly(paused)).toBe(0);
    expect(toMonthly(canceled)).toBe(0);
    expect(toYearly(paused)).toBe(0);
    expect(mrr([active, paused, canceled])).toBe(10);
    expect(arr([active, paused, canceled])).toBe(120);
  });

  it('treats missing status as active', () => {
    expect(mrr([sub({ name: 'Default', price: 9, cycle: 'monthly' })])).toBe(9);
  });
});

describe('nextOccurrence', () => {
  it('advances weekly by 7 UTC days', () => {
    expect(nextOccurrence('2026-01-31', 'weekly')).toBe('2026-02-07');
  });

  it('clamps monthly Jan 31 to last day of February', () => {
    expect(nextOccurrence('2026-01-31', 'monthly')).toBe('2026-02-28');
  });

  it('walks from the clamped date without restoring the original day', () => {
    expect(nextOccurrence('2026-02-28', 'monthly')).toBe('2026-03-28');
  });

  it('clamps April-bound 31 to April 30', () => {
    expect(nextOccurrence('2026-03-31', 'monthly')).toBe('2026-04-30');
  });

  it('rolls December into the next year', () => {
    expect(nextOccurrence('2026-12-31', 'monthly')).toBe('2027-01-31');
  });

  it('advances yearly and clamps Feb 29', () => {
    expect(nextOccurrence('2026-08-21', 'yearly')).toBe('2027-08-21');
    expect(nextOccurrence('2024-02-29', 'yearly')).toBe('2025-02-28');
  });
});

describe('chargesInRange / upcomingCharges', () => {
  it('walks a weekly charge through an inclusive range', () => {
    const netflix = sub({
      name: 'Weekly',
      price: 5,
      cycle: 'weekly',
      next_charge_date: '2026-01-01',
    });
    const events = chargesInRange([netflix], '2026-01-01', '2026-01-15');
    expect(events.map((e) => e.date)).toEqual(['2026-01-01', '2026-01-08', '2026-01-15']);
    expect(events.every((e) => e.amount === 5)).toBe(true);
  });

  it('walks a past next_charge_date forward into the window', () => {
    const s = sub({
      name: 'Old seed',
      price: 12,
      cycle: 'monthly',
      next_charge_date: '2026-01-21',
    });
    const events = chargesInRange([s], '2026-08-01', '2026-08-31');
    expect(events.map((e) => e.date)).toEqual(['2026-08-21']);
  });

  it('skips paused and canceled subscriptions', () => {
    const paused = sub({
      name: 'Paused',
      price: 9,
      cycle: 'monthly',
      status: 'paused',
      next_charge_date: '2026-08-10',
    });
    expect(chargesInRange([paused], '2026-08-01', '2026-08-31')).toEqual([]);
  });

  it('returns upcoming charges sorted by date then name', () => {
    const b = sub({ name: 'Beta', price: 2, cycle: 'monthly', next_charge_date: '2026-08-22' });
    const a = sub({ name: 'Alpha', price: 3, cycle: 'monthly', next_charge_date: '2026-08-22' });
    const later = sub({ name: 'Later', price: 4, cycle: 'monthly', next_charge_date: '2026-09-01' });
    const tooFar = sub({ name: 'Far', price: 5, cycle: 'monthly', next_charge_date: '2026-10-01' });
    const dates = upcomingCharges([later, b, tooFar, a], 30, '2026-08-21').map((e) => `${e.date}:${e.sub.name}`);
    expect(dates).toEqual(['2026-08-22:Alpha', '2026-08-22:Beta', '2026-09-01:Later']);
  });

  it('addUtcDays stays on civil dates', () => {
    expect(addUtcDays('2026-08-21', 30)).toBe('2026-09-20');
  });
});

describe('cancelUnusedSavings', () => {
  const daysAgoISO = (days: number): string => new Date(Date.now() - days * 86_400_000).toISOString();

  it('sums MRR of active subs unused longer than the default 30 days', () => {
    const unusedMonthly = sub({ name: 'Idle', price: 12, cycle: 'monthly', last_used_date: daysAgoISO(45) });
    const unusedWeekly = sub({ name: 'Idle weekly', price: 10, cycle: 'weekly', last_used_date: daysAgoISO(90) });
    const recent = sub({ name: 'Fresh', price: 99, cycle: 'monthly', last_used_date: daysAgoISO(5) });
    const neverTracked = sub({ name: 'Unknown', price: 40, cycle: 'monthly', last_used_date: null });

    expect(cancelUnusedSavings([unusedMonthly, unusedWeekly, recent, neverTracked])).toBe(12 + 10 * 4.33);
  });

  it('honors unusedDays and ignores paused or canceled', () => {
    const forty = sub({ name: 'Forty', price: 20, cycle: 'monthly', last_used_date: daysAgoISO(40) });
    const paused = sub({
      name: 'Paused idle',
      price: 50,
      cycle: 'monthly',
      status: 'paused',
      last_used_date: daysAgoISO(200),
    });
    const canceled = sub({
      name: 'Canceled idle',
      price: 80,
      cycle: 'yearly',
      status: 'canceled',
      last_used_date: daysAgoISO(200),
    });

    expect(cancelUnusedSavings([forty, paused, canceled])).toBe(20);
    expect(cancelUnusedSavings([forty, paused, canceled], 60)).toBe(0);
  });
});

describe('duplicateNames', () => {
  it('groups case-insensitive name matches with length > 1', () => {
    const a = sub({ name: 'Netflix', price: 15, cycle: 'monthly' });
    const b = sub({ name: 'netflix', price: 7, cycle: 'monthly' });
    const c = sub({ name: 'NETFLIX', price: 20, cycle: 'yearly' });
    const solo = sub({ name: 'Spotify', price: 11, cycle: 'monthly' });

    const groups = duplicateNames([a, solo, b, c]);
    expect(groups).toHaveLength(1);
    expect(groups[0].map((s) => s.name)).toEqual(['Netflix', 'netflix', 'NETFLIX']);
  });

  it('returns one group per colliding name and ignores unique names', () => {
    const groups = duplicateNames([
      sub({ name: 'Hulu', price: 1, cycle: 'monthly' }),
      sub({ name: 'hulu', price: 2, cycle: 'monthly' }),
      sub({ name: 'Max', price: 3, cycle: 'monthly' }),
      sub({ name: 'max', price: 4, cycle: 'yearly' }),
      sub({ name: 'Disney+', price: 5, cycle: 'monthly' }),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0].map((s) => s.name)).toEqual(['Hulu', 'hulu']);
    expect(groups[1].map((s) => s.name)).toEqual(['Max', 'max']);
  });
});

describe('herfindahl / largestCategory / budgetGap', () => {
  it('HHI is 0.5 for two equal active monthly $10 in different categories', () => {
    const a = sub({ name: 'A', price: 10, cycle: 'monthly', category: 'Music' });
    const b = sub({ name: 'B', price: 10, cycle: 'monthly', category: 'AI' });
    expect(herfindahl([a, b])).toBe(0.5);
    expect(largestCategory([a, b])?.share).toBe(0.5);
  });

  it('ignores paused subscriptions in HHI', () => {
    const a = sub({ name: 'A', price: 10, cycle: 'monthly', category: 'Music' });
    const b = sub({ name: 'B', price: 10, cycle: 'monthly', category: 'AI' });
    const paused = sub({
      name: 'C',
      price: 100,
      cycle: 'monthly',
      category: 'Gaming',
      status: 'paused',
    });
    expect(herfindahl([a, b, paused])).toBe(0.5);
    expect(herfindahl([])).toBe(0);
    expect(herfindahl([paused])).toBe(0);
    expect(largestCategory([paused])).toBeNull();
  });

  it('budgetGap 40 vs 30 is gap 10 (over budget)', () => {
    const subs = [
      sub({ name: 'A', price: 20, cycle: 'monthly' }),
      sub({ name: 'B', price: 20, cycle: 'monthly' }),
    ];
    expect(mrr(subs)).toBe(40);
    expect(budgetGap(subs, 30)).toEqual({ budget: 30, mrr: 40, gap: 10 });
  });
});

describe('cashflowByMonth', () => {
  it('returns 12 UTC month totals from chargesInRange, active only', () => {
    const monthly = sub({
      name: 'Seat',
      price: 10,
      cycle: 'monthly',
      next_charge_date: '2026-01-15',
    });
    const yearly = sub({
      name: 'Annual',
      price: 120,
      cycle: 'yearly',
      next_charge_date: '2026-06-01',
    });
    const paused = sub({
      name: 'Paused',
      price: 999,
      cycle: 'monthly',
      status: 'paused',
      next_charge_date: '2026-01-01',
    });
    const weekly = sub({
      name: 'Weekly',
      price: 1,
      cycle: 'weekly',
      next_charge_date: '2026-01-01',
    });

    const months = cashflowByMonth([monthly, yearly, paused, weekly], 2026);
    expect(months).toHaveLength(12);
    expect(months[0]).toBe(10 + 5); // Jan 15 monthly + five weekly Thursdays
    expect(months[1]).toBe(10 + 4); // Feb
    expect(months[5]).toBe(10 + 120 + 4); // June yearly + four weekly
    expect(months[11]).toBe(10 + 5); // Dec
    expect(months.reduce((a, n) => a + n, 0)).toBe(10 * 12 + 120 + 53);
    expect(cashflowByMonth([], 2026)).toEqual(Array(12).fill(0));
  });

  it('walks a seed from the previous year into the target year', () => {
    const s = sub({
      name: 'Carry',
      price: 8,
      cycle: 'monthly',
      next_charge_date: '2025-12-10',
    });
    expect(cashflowByMonth([s], 2026).every((n) => n === 8)).toBe(true);
  });
});

describe('rollingCashflow', () => {
  it('starts at the supplied day and crosses the year boundary', () => {
    const beforeStart = sub({ name: 'Early', price: 5, cycle: 'yearly', next_charge_date: '2026-12-01' });
    const afterStart = sub({ name: 'Late', price: 7, cycle: 'monthly', next_charge_date: '2026-12-20' });
    const months = rollingCashflow([beforeStart, afterStart], '2026-12-15', 3);

    expect(months.map(({ year, month }) => `${year}-${month}`)).toEqual(['2026-12', '2027-1', '2027-2']);
    expect(months.map(({ amount, chargeCount }) => ({ amount, chargeCount }))).toEqual([
      { amount: 7, chargeCount: 1 },
      { amount: 7, chargeCount: 1 },
      { amount: 7, chargeCount: 1 },
    ]);
  });

  it('clamps the requested length and rejects malformed start dates', () => {
    expect(rollingCashflow([], '2026-01-01', -1)).toEqual([]);
    expect(rollingCashflow([], 'not-a-date', 12)).toEqual([]);
    expect(rollingCashflow([], '2026-01-01', 100)).toHaveLength(60);
  });
});

describe('stackRank / peakMonth / nextBigCharge', () => {
  it('stackRank shares for three monthly 5, 10, 15 are 0.5, 1/3, 1/6', () => {
    const rank = stackRank([
      sub({ name: 'Small', price: 5, cycle: 'monthly' }),
      sub({ name: 'Mid', price: 10, cycle: 'monthly' }),
      sub({ name: 'Large', price: 15, cycle: 'monthly' }),
    ]);
    expect(rank.map((r) => r.mrr)).toEqual([15, 10, 5]);
    expect(rank.map((r) => r.share)).toEqual([0.5, 1 / 3, 1 / 6]);
    expect(rank.map((r) => r.name)).toEqual(['Large', 'Mid', 'Small']);
  });

  it('stackRank excludes paused and breaks MRR ties by name', () => {
    const rank = stackRank([
      sub({ name: 'Zeta', price: 10, cycle: 'monthly' }),
      sub({ name: 'Huge', price: 99, cycle: 'monthly', status: 'paused' }),
      sub({ name: 'Alpha', price: 10, cycle: 'monthly' }),
    ]);
    expect(rank.map((r) => r.name)).toEqual(['Alpha', 'Zeta']);
    expect(rank[0].share).toBe(0.5);
  });

  it('stackRank share is 0 when total MRR is 0', () => {
    expect(stackRank([sub({ name: 'Paused', price: 10, cycle: 'monthly', status: 'paused' })])).toEqual([]);
    expect(stackRank([sub({ name: 'Free', price: 0, cycle: 'monthly' })])).toEqual([
      { name: 'Free', mrr: 0, share: 0 },
    ]);
  });

  it('peakMonth for a year with one Jan charge 20 is month 1 amount 20', () => {
    const s = sub({
      name: 'Once',
      price: 20,
      cycle: 'yearly',
      next_charge_date: '2026-01-15',
    });
    expect(peakMonth([s], 2026)).toEqual({ month: 1, amount: 20 });
  });

  it('peakMonth ties pick the smallest month number', () => {
    const jan = sub({ name: 'Jan', price: 20, cycle: 'yearly', next_charge_date: '2026-01-10' });
    const mar = sub({ name: 'Mar', price: 20, cycle: 'yearly', next_charge_date: '2026-03-10' });
    expect(peakMonth([jan, mar], 2026)).toEqual({ month: 1, amount: 20 });
    expect(peakMonth([], 2026)).toEqual({ month: 1, amount: 0 });
  });

  it('nextBigCharge picks max amount, then earlier date, then name', () => {
    const small = sub({ name: 'Small', price: 5, cycle: 'monthly', next_charge_date: '2026-08-22' });
    const late = sub({ name: 'Late', price: 20, cycle: 'monthly', next_charge_date: '2026-09-01' });
    const beta = sub({ name: 'Beta', price: 20, cycle: 'monthly', next_charge_date: '2026-08-22' });
    const alpha = sub({ name: 'Alpha', price: 20, cycle: 'monthly', next_charge_date: '2026-08-22' });
    const picked = nextBigCharge([small, late, beta, alpha], 30, '2026-08-21');
    expect(picked?.amount).toBe(20);
    expect(picked?.date).toBe('2026-08-22');
    expect(picked?.sub.name).toBe('Alpha');
  });

  it('nextBigCharge returns null when none', () => {
    expect(nextBigCharge([], 30, '2026-08-21')).toBeNull();
    const paused = sub({
      name: 'Paused',
      price: 50,
      cycle: 'monthly',
      status: 'paused',
      next_charge_date: '2026-08-22',
    });
    expect(nextBigCharge([paused], 30, '2026-08-21')).toBeNull();
  });
});

describe('weeklyBurn / cycleMix / collisionDays / pauseTopSavings', () => {
  it('weeklyBurn is mrr * 12 / 52', () => {
    const subs = [
      sub({ name: 'A', price: 10, cycle: 'monthly' }),
      sub({ name: 'B', price: 20, cycle: 'monthly' }),
    ];
    expect(weeklyBurn(subs)).toBe((30 * 12) / 52);
    expect(weeklyBurn([])).toBe(0);
    expect(weeklyBurn([sub({ name: 'Paused', price: 99, cycle: 'monthly', status: 'paused' })])).toBe(0);
  });

  it('cycleMix counts active rows and sums monthly MRR', () => {
    const mix = cycleMix([
      sub({ name: 'Week', price: 2, cycle: 'weekly' }),
      sub({ name: 'Month', price: 10, cycle: 'monthly' }),
      sub({ name: 'Year', price: 120, cycle: 'yearly' }),
      sub({ name: 'Idle', price: 50, cycle: 'monthly', status: 'paused' }),
    ]);
    expect(mix.weekly).toEqual({ count: 1, mrr: 2 * 4.33 });
    expect(mix.monthly).toEqual({ count: 1, mrr: 10 });
    expect(mix.yearly).toEqual({ count: 1, mrr: 10 });
    expect(cycleMix([])).toEqual({
      weekly: { count: 0, mrr: 0 },
      monthly: { count: 0, mrr: 0 },
      yearly: { count: 0, mrr: 0 },
    });
  });

  it('collisionDays lists dates with two or more charges', () => {
    const a = sub({ name: 'Alpha', price: 5, cycle: 'monthly', next_charge_date: '2026-08-22' });
    const b = sub({ name: 'Beta', price: 7, cycle: 'monthly', next_charge_date: '2026-08-22' });
    const c = sub({ name: 'Solo', price: 9, cycle: 'monthly', next_charge_date: '2026-08-23' });
    const collisions = collisionDays([a, b, c], 30, '2026-08-21');
    expect(collisions).toHaveLength(1);
    expect(collisions[0].date).toBe('2026-08-22');
    expect(collisions[0].count).toBe(2);
    expect(collisions[0].amount).toBe(12);
    expect(collisions[0].names).toEqual(['Alpha', 'Beta']);
    expect(collisionDays([c], 30, '2026-08-21')).toEqual([]);
    expect(collisionDays([], 30, '2026-08-21')).toEqual([]);
  });

  it('pauseTopSavings takes the top n stack-rank rows', () => {
    const subs = [
      sub({ name: 'Small', price: 5, cycle: 'monthly' }),
      sub({ name: 'Mid', price: 10, cycle: 'monthly' }),
      sub({ name: 'Large', price: 15, cycle: 'monthly' }),
      sub({ name: 'Paused', price: 99, cycle: 'monthly', status: 'paused' }),
    ];
    expect(pauseTopSavings(subs, 2)).toEqual({ names: ['Large', 'Mid'], mrr: 25 });
    expect(pauseTopSavings(subs, 0)).toEqual({ names: [], mrr: 0 });
    expect(pauseTopSavings(subs, -2)).toEqual({ names: [], mrr: 0 });
    expect(pauseTopSavings(subs, 1.9).names).toEqual(['Large']);
    expect(pauseTopSavings([], 3)).toEqual({ names: [], mrr: 0 });
  });
});

describe('quietestMonth / pausedMrr / categoryRank / upcomingTotal', () => {
  it('quietestMonth picks the min cashflow month, smallest number on ties', () => {
    const jan = sub({ name: 'Jan', price: 20, cycle: 'yearly', next_charge_date: '2026-01-10' });
    const mar = sub({ name: 'Mar', price: 5, cycle: 'yearly', next_charge_date: '2026-03-10' });
    expect(quietestMonth([jan, mar], 2026)).toEqual({ month: 2, amount: 0 });
    expect(quietestMonth([], 2026)).toEqual({ month: 1, amount: 0 });
    const even = sub({ name: 'Even', price: 8, cycle: 'monthly', next_charge_date: '2026-01-01' });
    expect(quietestMonth([even], 2026).month).toBe(1);
  });

  it('pausedMrr treats paused as active monthly and ignores canceled', () => {
    expect(
      pausedMrr([
        sub({ name: 'Live', price: 10, cycle: 'monthly' }),
        sub({ name: 'Hold', price: 24, cycle: 'yearly', status: 'paused' }),
        sub({ name: 'Gone', price: 99, cycle: 'monthly', status: 'canceled' }),
      ])
    ).toBe(2);
    expect(pausedMrr([])).toBe(0);
  });

  it('categoryRank shares and counts active rows', () => {
    const rank = categoryRank([
      sub({ name: 'A', price: 10, cycle: 'monthly', category: 'Music' }),
      sub({ name: 'B', price: 30, cycle: 'monthly', category: 'AI' }),
      sub({ name: 'C', price: 10, cycle: 'monthly', category: 'Music' }),
      sub({ name: 'D', price: 50, cycle: 'monthly', category: 'AI', status: 'paused' }),
    ]);
    expect(rank.map((r) => r.name)).toEqual(['AI', 'Music']);
    expect(rank[0]).toEqual({ name: 'AI', mrr: 30, share: 30 / 50, count: 1 });
    expect(rank[1]).toEqual({ name: 'Music', mrr: 20, share: 20 / 50, count: 2 });
    expect(categoryRank([sub({ name: 'Free', price: 0, cycle: 'monthly', category: 'Other' })])).toEqual([
      { name: 'Other', mrr: 0, share: 0, count: 1 },
    ]);
  });

  it('upcomingTotal sums upcomingCharges', () => {
    const a = sub({ name: 'A', price: 5, cycle: 'monthly', next_charge_date: '2026-08-22' });
    const b = sub({ name: 'B', price: 7, cycle: 'monthly', next_charge_date: '2026-08-22' });
    expect(upcomingTotal([a, b], 30, '2026-08-21')).toBe(12);
    expect(upcomingTotal([], 30, '2026-08-21')).toBe(0);
  });
});

describe('monthGrid', () => {
  it('is Sunday-start: 2026-01-01 is Thursday so the first week has four leading nulls', () => {
    const weeks = monthGrid(2026, 1);
    expect(weeks[0].slice(0, 4)).toEqual([null, null, null, null]);
    expect(weeks[0][4]?.toISOString().slice(0, 10)).toBe('2026-01-01');
    expect(weeks[0][4]?.getUTCDay()).toBe(4);
    expect(weeks.at(-1)?.[6]?.toISOString().slice(0, 10)).toBe('2026-01-31');
  });

  it('fills February 2026 (Sunday start, 28 days) as four complete weeks', () => {
    const weeks = monthGrid(2026, 2);
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0]?.toISOString().slice(0, 10)).toBe('2026-02-01');
    expect(weeks[3][6]?.toISOString().slice(0, 10)).toBe('2026-02-28');
    expect(weeks.flat().every(Boolean)).toBe(true);
  });
});
