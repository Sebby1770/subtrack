// Unit tests for the platform layer in lib/. These are the modules every API
// route depends on — the code that fails silently if it rots.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  rateLimit,
  rateLimitAsync,
  distributedRateLimitEnabled,
  clientKey,
} from '../lib/rate-limit';
import { cacheGet, cacheSet, cacheInvalidate, cached } from '../lib/cache';
import {
  createSubscriptionSchema,
  updateSubscriptionSchema,
  formatZodError,
} from '../lib/validation';
import { encryptJson, decryptJson, isEncryptionConfigured } from '../lib/crypto';
import { linearForecast, forecastWithMonths } from '../lib/forecast';
import { toMonthly, autoCategorize, daysBetween } from '../lib/utils';

// ---------------------------------------------------------------- rate limit

describe('rateLimit', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-03T00:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('allows a burst up to the limit, then rejects', () => {
    const key = `t-burst-${Math.random()}`;
    for (let i = 0; i < 5; i++) {
      expect(rateLimit(key, { limit: 5, refillPerSec: 1 }).allowed).toBe(true);
    }
    const rejected = rateLimit(key, { limit: 5, refillPerSec: 1 });
    expect(rejected.allowed).toBe(false);
    expect(rejected.retryAfterSec).toBeGreaterThan(0);
  });

  it('refills tokens over time at refillPerSec', () => {
    const key = `t-refill-${Math.random()}`;
    for (let i = 0; i < 3; i++) rateLimit(key, { limit: 3, refillPerSec: 2 });
    expect(rateLimit(key, { limit: 3, refillPerSec: 2 }).allowed).toBe(false);

    vi.advanceTimersByTime(1000); // 1s at 2 tokens/sec -> 2 tokens back
    expect(rateLimit(key, { limit: 3, refillPerSec: 2 }).allowed).toBe(true);
    expect(rateLimit(key, { limit: 3, refillPerSec: 2 }).allowed).toBe(true);
    expect(rateLimit(key, { limit: 3, refillPerSec: 2 }).allowed).toBe(false);
  });

  it('never refills past the bucket capacity', () => {
    const key = `t-cap-${Math.random()}`;
    rateLimit(key, { limit: 2, refillPerSec: 100 });
    vi.advanceTimersByTime(60_000);
    const r = rateLimit(key, { limit: 2, refillPerSec: 100 });
    expect(r.remaining).toBeLessThan(2); // capacity 2, one consumed
  });

  it('isolates buckets by key', () => {
    const a = `t-a-${Math.random()}`;
    const b = `t-b-${Math.random()}`;
    rateLimit(a, { limit: 1, refillPerSec: 0.01 });
    expect(rateLimit(a, { limit: 1, refillPerSec: 0.01 }).allowed).toBe(false);
    expect(rateLimit(b, { limit: 1, refillPerSec: 0.01 }).allowed).toBe(true);
  });
});

describe('rateLimitAsync (no Redis configured)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-03T00:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('falls back to the in-memory limiter when Upstash env is unset', async () => {
    // No UPSTASH_* vars in the test env, so the distributed path is disabled.
    expect(distributedRateLimitEnabled).toBe(false);
    const key = `t-async-${Math.random()}`;
    const first = await rateLimitAsync(key, { limit: 1, refillPerSec: 0.01 });
    expect(first.allowed).toBe(true);
    const second = await rateLimitAsync(key, { limit: 1, refillPerSec: 0.01 });
    expect(second.allowed).toBe(false);
  });
});

describe('clientKey', () => {
  it('prefers the first x-forwarded-for hop', () => {
    const req = new Request('http://x', {
      headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' },
    });
    expect(clientKey(req)).toBe('1.2.3.4');
  });

  it('falls back to x-real-ip, then "local"', () => {
    expect(clientKey(new Request('http://x', { headers: { 'x-real-ip': '9.9.9.9' } }))).toBe(
      '9.9.9.9',
    );
    expect(clientKey(new Request('http://x'))).toBe('local');
  });
});

// --------------------------------------------------------------------- cache

describe('cache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-03T00:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('stores and expires values by TTL', () => {
    const key = `c-ttl-${Math.random()}`;
    cacheSet(key, 'hello', 1000);
    expect(cacheGet<string>(key)).toBe('hello');
    vi.advanceTimersByTime(1001);
    expect(cacheGet<string>(key)).toBeUndefined();
  });

  it('cached() reports a miss then a hit, and recomputes after expiry', async () => {
    const key = `c-hit-${Math.random()}`;
    let calls = 0;
    const fn = async () => {
      calls += 1;
      return calls;
    };
    const first = await cached(key, 1000, fn);
    expect(first).toEqual({ value: 1, hit: false });
    const second = await cached(key, 1000, fn);
    expect(second).toEqual({ value: 1, hit: true });
    vi.advanceTimersByTime(1500);
    const third = await cached(key, 1000, fn);
    expect(third).toEqual({ value: 2, hit: false });
  });

  it('invalidates every key sharing a prefix', () => {
    const p = `c-inv-${Math.random()}`;
    cacheSet(`${p}:1`, 1, 10_000);
    cacheSet(`${p}:2`, 2, 10_000);
    cacheSet(`other-${p}`, 3, 10_000);
    cacheInvalidate(p);
    expect(cacheGet(`${p}:1`)).toBeUndefined();
    expect(cacheGet(`${p}:2`)).toBeUndefined();
    expect(cacheGet(`other-${p}`)).toBe(3);
  });
});

// ---------------------------------------------------------------- validation

describe('validation', () => {
  it('accepts a valid create payload and coerces string prices', () => {
    const parsed = createSubscriptionSchema.safeParse({
      name: '  Netflix  ',
      price: '15.99',
      cycle: 'monthly',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe('Netflix'); // trimmed
      expect(parsed.data.price).toBe(15.99); // coerced
    }
  });

  it('rejects missing name, non-positive price, and bad cycle', () => {
    const bad = createSubscriptionSchema.safeParse({ name: '', price: -5, cycle: 'daily' });
    expect(bad.success).toBe(false);
    if (!bad.success) {
      const fields = formatZodError(bad.error);
      expect(Object.keys(fields)).toEqual(expect.arrayContaining(['name', 'price', 'cycle']));
    }
  });

  it('update schema allows partial payloads but still validates present fields', () => {
    expect(updateSubscriptionSchema.safeParse({}).success).toBe(true);
    expect(updateSubscriptionSchema.safeParse({ price: 12 }).success).toBe(true);
    expect(updateSubscriptionSchema.safeParse({ price: -1 }).success).toBe(false);
  });
});

// -------------------------------------------------------------------- crypto

describe('crypto', () => {
  const KEY = 'unit-test-key-not-secret';
  beforeEach(() => {
    process.env.APP_ENCRYPTION_KEY = KEY;
  });
  afterEach(() => {
    delete process.env.APP_ENCRYPTION_KEY;
  });

  it('round-trips JSON through AES-256-GCM', () => {
    const payload = { user: 'u1', subs: [{ name: 'Spotify', price: 11.99 }] };
    const blob = encryptJson(payload);
    expect(blob).not.toContain('Spotify');
    expect(decryptJson<typeof payload>(blob)).toEqual(payload);
  });

  it('rejects tampered ciphertext (GCM auth)', () => {
    const blob = encryptJson({ ok: true });
    const bytes = Buffer.from(blob, 'base64');
    bytes[bytes.length - 1] ^= 0x01; // flip one ciphertext bit
    expect(() => decryptJson(bytes.toString('base64'))).toThrow();
  });

  it('reports configuration and throws without a key', () => {
    expect(isEncryptionConfigured()).toBe(true);
    delete process.env.APP_ENCRYPTION_KEY;
    expect(isEncryptionConfigured()).toBe(false);
    expect(() => encryptJson({})).toThrow(/APP_ENCRYPTION_KEY/);
  });
});

// ------------------------------------------------------------------ forecast

describe('forecast', () => {
  it('handles empty and single-point histories', () => {
    expect(linearForecast([], 3)).toEqual([0, 0, 0]);
    expect(linearForecast([42], 2)).toEqual([42, 42]);
  });

  it('projects a flat history flat and a rising history upward', () => {
    for (const v of linearForecast([100, 100, 100, 100], 4)) {
      expect(v).toBeCloseTo(100, 6);
    }
    const rising = linearForecast([10, 20, 30, 40], 3);
    expect(rising[0]).toBeCloseTo(50, 6);
    expect(rising[2]).toBeGreaterThan(rising[0]);
  });

  it('clamps a steep decline at zero instead of going negative', () => {
    for (const v of linearForecast([90, 60, 30], 5)) {
      expect(v).toBeGreaterThanOrEqual(0);
    }
  });

  it('labels months correctly across a year boundary', () => {
    const points = forecastWithMonths([50, 50], new Date(2026, 10, 15), 3); // Nov 2026
    expect(points.map((p) => p.month)).toEqual(['2026-12', '2027-01', '2027-02']);
    expect(points[0].projected).toBeCloseTo(50, 2);
  });
});

// --------------------------------------------------------------------- utils

describe('utils', () => {
  it('normalises every cycle to a monthly amount', () => {
    expect(toMonthly({ price: 120, cycle: 'yearly' })).toBeCloseTo(10);
    expect(toMonthly({ price: 10, cycle: 'weekly' })).toBeCloseTo(43.3);
    expect(toMonthly({ price: 15, cycle: 'monthly' })).toBe(15);
  });

  it('auto-categorises by keyword, case-insensitively, with a fallback', () => {
    expect(autoCategorize('Netflix Premium')).toBe('Entertainment');
    expect(autoCategorize('SPOTIFY')).toBe('Music');
    expect(autoCategorize('Claude Pro')).toBe('AI');
    expect(autoCategorize('Totally Unknown Service')).toBe('Other');
  });

  it('daysBetween returns 0 for null dates', () => {
    expect(daysBetween(null)).toBe(0);
  });
});
