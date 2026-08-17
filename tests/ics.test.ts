import { describe, expect, it } from 'vitest';
import { buildIcs } from '@/lib/ics';
import { Subscription } from '@/lib/utils';

const sample: Subscription = {
  id: '1',
  user_id: 'u',
  name: 'Netflix',
  price: 15.99,
  cycle: 'monthly',
  category: 'Entertainment',
  next_charge_date: '2026-08-20',
  last_used_date: '2026-08-10',
  created_at: '2026-01-01T00:00:00.000Z',
  status: 'active',
  notes: null,
  url: null,
  currency: 'USD',
};

describe('buildIcs', () => {
  it('contains BEGIN:VCALENDAR and a SUMMARY', () => {
    const ics = buildIcs([sample], 90, new Date(2026, 7, 17));
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('SUMMARY:Netflix');
    expect(ics).toContain('DTSTART;VALUE=DATE:20260820');
    expect(ics).toContain('\r\n');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
  });
});
