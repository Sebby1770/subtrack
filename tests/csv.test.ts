import { describe, expect, it } from 'vitest';
import { parseCsvLine, parseSubscriptions, serializeSubscriptions } from '@/lib/csv';
import { Subscription } from '@/lib/utils';

const sample: Subscription[] = [
  {
    id: '1',
    user_id: 'u',
    name: 'Netflix',
    price: 15.99,
    cycle: 'monthly',
    category: 'Entertainment',
    next_charge_date: '2026-09-01',
    last_used_date: '2026-08-10',
    created_at: '2026-01-01T00:00:00.000Z',
    status: 'active',
    notes: 'Family, "shared"',
    url: 'https://netflix.com',
    currency: 'USD',
  },
];

describe('CSV serialize / parse', () => {
  it('round-trips quoted notes', () => {
    const csv = serializeSubscriptions(sample);
    expect(csv.split('\n')[0]).toContain('name');
    const rows = parseSubscriptions(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe('Netflix');
    expect(rows[0].price).toBe(15.99);
    expect(rows[0].notes).toBe('Family, "shared"');
    expect(rows[0].url).toBe('https://netflix.com');
    expect(rows[0].status).toBe('active');
  });

  it('parses a headerless row with defaults', () => {
    const rows = parseSubscriptions('Spotify,10.99,monthly');
    expect(rows[0].name).toBe('Spotify');
    expect(rows[0].cycle).toBe('monthly');
    expect(rows[0].category).toBe('Music');
  });

  it('parseCsvLine handles escaped quotes', () => {
    expect(parseCsvLine('a,"b,c","d ""e"" f"')).toEqual(['a', 'b,c', 'd "e" f']);
  });
});
