import { describe, expect, it } from 'vitest';
import {
  advanceChargeDate,
  autoCategorize,
  daysBetween,
  daysSince,
  fmt,
  toISODate,
  toMonthly,
} from '@/lib/utils';

describe('toMonthly', () => {
  it('returns monthly price unchanged', () => {
    expect(toMonthly({ price: 10, cycle: 'monthly' })).toBe(10);
  });

  it('divides yearly by 12', () => {
    expect(toMonthly({ price: 120, cycle: 'yearly' })).toBe(10);
  });

  it('multiplies weekly by 4.33', () => {
    expect(toMonthly({ price: 10, cycle: 'weekly' })).toBeCloseTo(43.3);
  });
});

describe('autoCategorize', () => {
  it('maps known services', () => {
    expect(autoCategorize('ChatGPT Plus')).toBe('AI');
    expect(autoCategorize('Grok Build')).toBe('AI');
    expect(autoCategorize('xAI API')).toBe('AI');
    expect(autoCategorize('YouTube Premium')).toBe('Entertainment');
    expect(autoCategorize('Adobe CC')).toBe('Productivity');
    expect(autoCategorize('Canva Pro')).toBe('Productivity');
    expect(autoCategorize('Grammarly')).toBe('Productivity');
    expect(autoCategorize('1Password')).toBe('Security');
    expect(autoCategorize('LastPass')).toBe('Security');
    expect(autoCategorize('NordVPN')).toBe('Security');
    expect(autoCategorize('ExpressVPN')).toBe('Security');
    expect(autoCategorize('Netflix')).toBe('Entertainment');
    expect(autoCategorize('Spotify')).toBe('Music');
  });

  it('falls back to Other', () => {
    expect(autoCategorize('Unknown Widget Club')).toBe('Other');
  });
});

describe('daysBetween / daysSince', () => {
  it('returns 0 for null', () => {
    expect(daysBetween(null)).toBe(0);
    expect(daysSince(null)).toBe(0);
  });

  it('counts whole days from today', () => {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    expect(daysBetween(toISODate(tomorrow))).toBe(1);
    expect(daysSince(toISODate(yesterday))).toBe(1);
    expect(daysBetween(toISODate(now))).toBe(0);
    expect(daysSince(toISODate(now))).toBe(0);
  });
});

describe('advanceChargeDate', () => {
  it('advances weekly, monthly, and yearly', () => {
    expect(advanceChargeDate('2026-01-15', 'weekly')).toBe('2026-01-22');
    expect(advanceChargeDate('2026-01-15', 'monthly')).toBe('2026-02-15');
    expect(advanceChargeDate('2026-01-15', 'yearly')).toBe('2027-01-15');
  });
});

describe('fmt', () => {
  it('formats USD by default', () => {
    expect(fmt(10)).toBe('$10.00');
    expect(fmt(10, 'USD')).toBe('$10.00');
  });

  it('formats other currencies via Intl', () => {
    expect(fmt(10, 'EUR')).toBe('€10.00');
    expect(fmt(10, 'GBP')).toBe('£10.00');
  });

  it('falls back on invalid currency codes', () => {
    expect(fmt(10, 'NOTACODE')).toBe('$10.00');
  });
});
