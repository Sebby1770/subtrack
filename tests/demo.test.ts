import { describe, expect, it } from 'vitest';
import { buildAlerts } from '@/lib/alerts';
import { DEMO_PROFILE, getSeedProfile, getSeedSubscriptions } from '@/lib/demo';

describe('demo seed integrity', () => {
  it('includes unused, upcoming, and duplicate-category rows', () => {
    const seed = getSeedSubscriptions();
    expect(seed.length).toBeGreaterThanOrEqual(6);
    const alerts = buildAlerts(seed, getSeedProfile().monthly_budget);
    expect(alerts.some((a) => a.kind === 'unused')).toBe(true);
    expect(alerts.some((a) => a.kind === 'renewing-soon')).toBe(true);
    expect(alerts.some((a) => a.kind === 'duplicate')).toBe(true);
    const entertainment = seed.filter((s) => s.category === 'Entertainment' && (s.status || 'active') === 'active');
    expect(entertainment.length).toBeGreaterThanOrEqual(2);
  });

  it('treats demo users as Pro with a budget that can fire over-budget', () => {
    const profile = getSeedProfile();
    expect(profile.is_pro).toBe(true);
    expect(profile.monthly_budget).toBe(DEMO_PROFILE.monthly_budget);
    const monthly = getSeedSubscriptions()
      .filter((s) => (s.status || 'active') === 'active')
      .reduce((a, s) => a + (s.cycle === 'yearly' ? s.price / 12 : s.cycle === 'weekly' ? s.price * 4.33 : s.price), 0);
    expect(monthly).toBeGreaterThan(profile.monthly_budget!);
    const alerts = buildAlerts(getSeedSubscriptions(), profile.monthly_budget);
    expect(alerts.some((a) => a.kind === 'over-budget')).toBe(true);
  });
});
