import { describe, expect, it } from 'vitest';
import { buildAlerts } from '@/lib/alerts';
import { Subscription, toISODate } from '@/lib/utils';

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

function offset(days: number) {
  const n = new Date();
  return toISODate(new Date(n.getFullYear(), n.getMonth(), n.getDate() + days));
}

describe('buildAlerts', () => {
  it('flags unused subscriptions older than 30 days', () => {
    const alerts = buildAlerts([
      sub({ id: '1', name: 'Gym', price: 30, last_used_date: offset(-45), category: 'Fitness' }),
    ]);
    expect(alerts.some((a) => a.kind === 'unused' && a.subscriptionIds.includes('1'))).toBe(true);
  });

  it('flags renewals within 7 days', () => {
    const alerts = buildAlerts([
      sub({ id: '2', name: 'Spotify', price: 11, next_charge_date: offset(3), category: 'Music' }),
    ]);
    expect(alerts.some((a) => a.kind === 'renewing-soon' && a.subscriptionIds.includes('2'))).toBe(true);
  });

  it('flags duplicate categories', () => {
    const alerts = buildAlerts([
      sub({ id: 'a', name: 'Netflix', price: 15, category: 'Entertainment' }),
      sub({ id: 'b', name: 'Hulu', price: 18, category: 'Entertainment' }),
    ]);
    const dup = alerts.find((a) => a.kind === 'duplicate');
    expect(dup).toBeTruthy();
    expect(dup?.subscriptionIds).toEqual(['a', 'b']);
  });

  it('flags over-budget when monthly spend exceeds budget', () => {
    const alerts = buildAlerts(
      [
        sub({ id: 'a', name: 'Netflix', price: 50, category: 'Entertainment' }),
        sub({ id: 'b', name: 'Gym', price: 40, category: 'Fitness' }),
      ],
      60
    );
    const over = alerts.find((a) => a.kind === 'over-budget');
    expect(over).toBeTruthy();
    expect(over?.amount).toBeCloseTo(30);
  });

  it('ignores paused and cancelled rows for spend alerts', () => {
    const alerts = buildAlerts(
      [
        sub({ id: 'a', name: 'Adobe', price: 60, category: 'Productivity', status: 'paused', last_used_date: offset(-90) }),
        sub({
          id: 'b',
          name: 'Old Gym',
          price: 40,
          category: 'Fitness',
          status: 'cancelled',
          next_charge_date: offset(1),
        }),
      ],
      10
    );
    expect(alerts).toHaveLength(0);
  });
});
