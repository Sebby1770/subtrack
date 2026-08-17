import { describe, expect, it } from 'vitest';
import { annualize, applyRollForward, chargesInWindow, nameKey, rollForward, sumWindow } from '@/lib/cashflow';
import { Subscription } from '@/lib/utils';

const today = new Date(2026, 7, 17);

function sub(partial: Partial<Subscription> & Pick<Subscription, 'id' | 'name' | 'price'>): Subscription {
  return {
    user_id: 'u',
    cycle: 'monthly',
    category: 'Other',
    next_charge_date: null,
    last_used_date: null,
    created_at: '2026-01-01T00:00:00.000Z',
    status: 'active',
    notes: null,
    url: null,
    currency: 'USD',
    ...partial,
  };
}

describe('rollForward', () => {
  it('advances past weekly, monthly, and yearly dates to the first on-or-after today', () => {
    expect(rollForward('2026-08-03', 'weekly', today)).toBe('2026-08-17');
    expect(rollForward('2026-06-17', 'monthly', today)).toBe('2026-08-17');
    expect(rollForward('2024-08-17', 'yearly', today)).toBe('2026-08-17');
    expect(rollForward('2026-09-01', 'monthly', today)).toBe('2026-09-01');
    expect(rollForward('2026-08-17', 'monthly', today)).toBe('2026-08-17');
    expect(rollForward(null, 'monthly', today)).toBeNull();
    expect(rollForward(undefined, 'weekly', today)).toBeNull();
  });

  it('applyRollForward only rolls active past-due rows', () => {
    const past = sub({ id: '1', name: 'Netflix', price: 15, next_charge_date: '2026-06-17' });
    expect(applyRollForward(past, today).next_charge_date).toBe('2026-08-17');
    expect(applyRollForward({ ...past, status: 'paused' }, today).next_charge_date).toBe('2026-06-17');
  });
});

describe('chargesInWindow', () => {
  it('counts every rolled charge in the inclusive window', () => {
    const weekly = sub({
      id: 'w',
      name: 'NYT',
      price: 5,
      cycle: 'weekly',
      next_charge_date: '2026-08-17',
    });
    const monthly = sub({
      id: 'm',
      name: 'Spotify',
      price: 11,
      cycle: 'monthly',
      next_charge_date: '2026-06-17',
    });
    const paused = sub({
      id: 'p',
      name: 'Adobe',
      price: 60,
      next_charge_date: '2026-08-18',
      status: 'paused',
    });

    const weeklyEvents = chargesInWindow([weekly], 30, today);
    expect(weeklyEvents.map((e) => e.date)).toEqual([
      '2026-08-17',
      '2026-08-24',
      '2026-08-31',
      '2026-09-07',
      '2026-09-14',
    ]);

    const mixed = chargesInWindow([weekly, monthly, paused], 30, today);
    expect(mixed).toHaveLength(6);
    expect(sumWindow([weekly, monthly, paused], 30, today)).toBe(5 * 5 + 11);
  });
});

describe('nameKey', () => {
  it('collides names that differ only by punctuation or spaces', () => {
    expect(nameKey('Netflix')).toBe(nameKey('netflix!'));
    expect(nameKey('Netflix')).toBe(nameKey('Net Flix'));
    expect(nameKey('Netflix')).toBe(nameKey('net-flix'));
    expect(nameKey('Hulu')).not.toBe(nameKey('Netflix'));
  });
});

describe('annualize', () => {
  it('converts weekly, monthly, and yearly prices', () => {
    expect(annualize({ price: 10, cycle: 'weekly' })).toBe(520);
    expect(annualize({ price: 10, cycle: 'monthly' })).toBe(120);
    expect(annualize({ price: 120, cycle: 'yearly' })).toBe(120);
  });
});
