// Tests for the operational counters behind /api/metrics and /status.
import { beforeEach, describe, expect, it } from 'vitest';

import {
  metricsPrometheus,
  metricsSnapshot,
  recordCacheHit,
  recordCacheMiss,
  recordError,
  recordRateLimited,
  recordRequest,
  resetMetrics,
} from '../lib/metrics';
import { cached } from '../lib/cache';

describe('metrics', () => {
  beforeEach(() => resetMetrics());

  it('counts requests per route and in total', () => {
    recordRequest('GET /api/subscriptions');
    recordRequest('GET /api/subscriptions');
    recordRequest('POST /api/subscriptions');
    const s = metricsSnapshot();
    expect(s.requests).toBe(3);
    expect(s.routes['GET /api/subscriptions']).toBe(2);
    expect(s.routes['POST /api/subscriptions']).toBe(1);
  });

  it('tracks errors, rate limits, and the cache hit ratio', () => {
    recordError();
    recordRateLimited();
    recordCacheHit();
    recordCacheHit();
    recordCacheMiss();
    const s = metricsSnapshot();
    expect(s.errors).toBe(1);
    expect(s.rateLimited).toBe(1);
    expect(s.cacheHitRatio).toBeCloseTo(2 / 3);
  });

  it('reports a zero hit ratio with no lookups (no NaN)', () => {
    expect(metricsSnapshot().cacheHitRatio).toBe(0);
  });

  it('cached() feeds the hit/miss counters', async () => {
    const key = `m-int-${Math.random()}`;
    await cached(key, 10_000, async () => 1); // miss
    await cached(key, 10_000, async () => 1); // hit
    const s = metricsSnapshot();
    expect(s.cacheMisses).toBe(1);
    expect(s.cacheHits).toBe(1);
  });

  it('emits parseable Prometheus text with route labels', () => {
    recordRequest('GET /api/health');
    const text = metricsPrometheus();
    expect(text).toContain('# TYPE subtrack_http_requests_total counter');
    expect(text).toContain('subtrack_http_requests_total 1');
    expect(text).toContain('subtrack_route_requests_total{route="GET /api/health"} 1');
    // Every non-comment line is "name[{labels}] value".
    for (const line of text.trim().split('\n')) {
      if (line.startsWith('#')) continue;
      expect(line).toMatch(/^[a-z_]+(\{.+\})? [\d.]+$/);
    }
  });
});
