import { describe, expect, it } from 'vitest';
import {
  addUtcDays,
  arr,
  chargesInRange,
  monthGrid,
  mrr,
  nextOccurrence,
  toYearly,
  upcomingCharges,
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
