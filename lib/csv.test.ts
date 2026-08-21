import { describe, expect, it } from 'vitest';
import { csvEscape, parseSubscriptionsCsv, subscriptionsToCsv } from './csv';
import type { Subscription } from './utils';

const sub = (over: Partial<Subscription> & Pick<Subscription, 'name' | 'price' | 'cycle'>): Subscription => ({
  id: '1',
  user_id: 'u1',
  category: 'Other',
  next_charge_date: '2026-09-01',
  last_used_date: '2026-08-01',
  created_at: '2026-01-01T00:00:00.000Z',
  ...over,
});

describe('csvEscape', () => {
  it('quotes commas, quotes, and newlines', () => {
    expect(csvEscape('plain')).toBe('plain');
    expect(csvEscape('Acme, Inc.')).toBe('"Acme, Inc."');
    expect(csvEscape('He said "hi"')).toBe('"He said ""hi"""');
    expect(csvEscape('line\nbreak')).toBe('"line\nbreak"');
  });
});

describe('subscriptionsToCsv / parseSubscriptionsCsv', () => {
  it('roundtrips a name that contains a comma', () => {
    const csv = subscriptionsToCsv([
      sub({ name: 'Acme, Inc.', price: 9.99, cycle: 'monthly', notes: 'team plan' }),
    ]);
    expect(csv.startsWith('name,price,cycle,category,next_charge_date,last_used_date,status,notes')).toBe(true);
    expect(csv).toContain('"Acme, Inc."');

    const { ok, errors } = parseSubscriptionsCsv(csv);
    expect(errors).toEqual([]);
    expect(ok).toHaveLength(1);
    expect(ok[0].name).toBe('Acme, Inc.');
    expect(ok[0].price).toBe(9.99);
    expect(ok[0].cycle).toBe('monthly');
    expect(ok[0].notes).toBe('team plan');
    expect(ok[0].status).toBe('active');
  });

  it('skips bad rows and reports errors with line numbers', () => {
    const text = [
      'name,price,cycle,category,next_charge_date,last_used_date,status,notes',
      'Good,10,monthly,AI,2026-09-01,2026-08-01,active,',
      ',10,monthly,AI,2026-09-01,,active,',
      'BadPrice,nope,monthly,AI,2026-09-01,,active,',
      'EmptyPrice,,monthly,AI,2026-09-01,,active,',
      'BadCycle,10,hourly,AI,2026-09-01,,active,',
      'BadStatus,10,monthly,AI,2026-09-01,,frozen,',
      'BadDate,10,monthly,AI,31/01/2026,,active,',
    ].join('\n');

    const { ok, errors } = parseSubscriptionsCsv(text);
    expect(ok.map((r) => r.name)).toEqual(['Good']);
    expect(errors.map((e) => e.line)).toEqual([3, 4, 5, 6, 7, 8]);
    expect(errors.every((e) => e.message.length > 0)).toBe(true);
  });

  it('defaults status to active and empty dates to null', () => {
    const { ok, errors } = parseSubscriptionsCsv('name,price,cycle\nSpotify,9.99,monthly');
    expect(errors).toEqual([]);
    expect(ok[0]).toMatchObject({
      name: 'Spotify',
      price: 9.99,
      cycle: 'monthly',
      category: 'Other',
      next_charge_date: null,
      last_used_date: null,
      status: 'active',
      notes: '',
    });
  });

  it('roundtrips paused status and quoted notes', () => {
    const csv = subscriptionsToCsv([
      sub({
        name: 'Gym',
        price: 40,
        cycle: 'monthly',
        status: 'paused',
        notes: 'Paused, "for now"',
      }),
    ]);
    const { ok, errors } = parseSubscriptionsCsv(csv);
    expect(errors).toEqual([]);
    expect(ok[0].status).toBe('paused');
    expect(ok[0].notes).toBe('Paused, "for now"');
  });
});
