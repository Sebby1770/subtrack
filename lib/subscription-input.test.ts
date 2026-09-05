import { describe, expect, it } from 'vitest';
import { validateSubscriptionCreate, validateSubscriptionPatch } from './subscription-input';

describe('validateSubscriptionCreate', () => {
  it('normalizes a complete subscription', () => {
    const result = validateSubscriptionCreate({
      name: '  Spotify  ',
      price: '12.99',
      cycle: 'monthly',
      category: ' Music ',
      next_charge_date: '2026-10-01',
      last_used_date: '',
      status: 'paused',
      notes: '  family plan ',
    });

    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Spotify',
        price: 12.99,
        cycle: 'monthly',
        category: 'Music',
        next_charge_date: '2026-10-01',
        last_used_date: null,
        status: 'paused',
        notes: 'family plan',
      },
    });
  });

  it('auto-categorizes and supplies safe defaults', () => {
    const result = validateSubscriptionCreate({ name: 'GitHub Actions', price: 10, cycle: 'monthly' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.category).toBe('Developer');
    expect(result.value.status).toBe('active');
    expect(result.value.last_used_date).toBeNull();
    expect(result.value.next_charge_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it.each([
    [{ price: 10, cycle: 'monthly' }, 'Name is required.'],
    [{ name: 'A', price: '', cycle: 'monthly' }, 'Price must be a valid amount'],
    [{ name: 'A', price: 10.999, cycle: 'monthly' }, 'at most two decimal places'],
    [{ name: 'A', price: -1, cycle: 'monthly' }, 'Price must be between'],
    [{ name: 'A', price: 10, cycle: 'daily' }, 'Billing cycle must be'],
    [{ name: 'A', price: 10, cycle: 'monthly', status: 'archived' }, 'Status must be'],
    [{ name: 'A', price: 10, cycle: 'monthly', next_charge_date: '2026-02-31' }, 'valid calendar date'],
    [{ name: 'A', price: 10, cycle: 'monthly', last_used_date: '9999-12-31' }, 'cannot be in the future'],
  ])('rejects invalid input %#', (input, message) => {
    const result = validateSubscriptionCreate(input);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain(message);
  });

  it('rejects unapproved fields instead of silently accepting privilege data', () => {
    const result = validateSubscriptionCreate({
      name: 'A',
      price: 10,
      cycle: 'monthly',
      user_id: 'someone-else',
    });
    expect(result).toEqual({ ok: false, error: 'Unexpected field: user_id.' });
  });
});

describe('validateSubscriptionPatch', () => {
  it('accepts a focused partial update', () => {
    expect(validateSubscriptionPatch({ status: 'paused', notes: '' })).toEqual({
      ok: true,
      value: { status: 'paused', notes: null },
    });
  });

  it('rejects empty and non-object patches', () => {
    expect(validateSubscriptionPatch({})).toEqual({
      ok: false,
      error: 'Provide at least one field to update.',
    });
    expect(validateSubscriptionPatch(null)).toEqual({
      ok: false,
      error: 'Request body must be a JSON object.',
    });
  });
});
