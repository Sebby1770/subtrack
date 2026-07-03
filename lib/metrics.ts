// In-process operational counters — the numbers behind QPS, throughput,
// error-rate and cache effectiveness. Incremented by withApi() and cached(),
// exposed at /api/metrics (JSON or Prometheus text) and rendered live on the
// public /status page. Counters reset on redeploy; in a multi-replica setup
// each replica reports its own and the scraper aggregates.

interface Counters {
  requests: number;
  errors: number;
  rateLimited: number;
  cacheHits: number;
  cacheMisses: number;
}

// Next.js bundles each route separately, and in dev every bundle gets its own
// copy of module-level state — so the counters must live on globalThis to be
// shared across routes (same pattern as caching a Prisma client).
interface MetricsState {
  counters: Counters;
  perRoute: Map<string, number>;
  startedAt: number;
}

const globalStore = globalThis as unknown as { __subtrackMetrics?: MetricsState };
const state: MetricsState = (globalStore.__subtrackMetrics ??= {
  counters: { requests: 0, errors: 0, rateLimited: 0, cacheHits: 0, cacheMisses: 0 },
  perRoute: new Map(),
  startedAt: Date.now(),
});
const { counters, perRoute } = state;
const startedAt = state.startedAt;

export function recordRequest(route: string): void {
  counters.requests += 1;
  perRoute.set(route, (perRoute.get(route) ?? 0) + 1);
}

export function recordError(): void {
  counters.errors += 1;
}

export function recordRateLimited(): void {
  counters.rateLimited += 1;
}

export function recordCacheHit(): void {
  counters.cacheHits += 1;
}

export function recordCacheMiss(): void {
  counters.cacheMisses += 1;
}

export interface MetricsSnapshot extends Counters {
  uptimeSec: number;
  cacheHitRatio: number;
  routes: Record<string, number>;
}

export function metricsSnapshot(): MetricsSnapshot {
  const lookups = counters.cacheHits + counters.cacheMisses;
  return {
    ...counters,
    uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    cacheHitRatio: lookups === 0 ? 0 : counters.cacheHits / lookups,
    routes: Object.fromEntries(perRoute),
  };
}

/** Prometheus text exposition (version 0.0.4) for scrapers. */
export function metricsPrometheus(): string {
  const s = metricsSnapshot();
  const lines = [
    '# HELP subtrack_http_requests_total Total API requests.',
    '# TYPE subtrack_http_requests_total counter',
    `subtrack_http_requests_total ${s.requests}`,
    '# HELP subtrack_http_errors_total Unhandled handler errors.',
    '# TYPE subtrack_http_errors_total counter',
    `subtrack_http_errors_total ${s.errors}`,
    '# HELP subtrack_rate_limited_total Requests rejected by the rate limiter.',
    '# TYPE subtrack_rate_limited_total counter',
    `subtrack_rate_limited_total ${s.rateLimited}`,
    '# HELP subtrack_cache_hits_total TTL cache hits.',
    '# TYPE subtrack_cache_hits_total counter',
    `subtrack_cache_hits_total ${s.cacheHits}`,
    '# HELP subtrack_cache_misses_total TTL cache misses.',
    '# TYPE subtrack_cache_misses_total counter',
    `subtrack_cache_misses_total ${s.cacheMisses}`,
    '# HELP subtrack_uptime_seconds Process uptime.',
    '# TYPE subtrack_uptime_seconds gauge',
    `subtrack_uptime_seconds ${s.uptimeSec}`,
  ];
  for (const [route, count] of Object.entries(s.routes)) {
    lines.push(`subtrack_route_requests_total{route="${route}"} ${count}`);
  }
  return lines.join('\n') + '\n';
}

/** Test hook: reset all counters (metrics are process-global). */
export function resetMetrics(): void {
  counters.requests = 0;
  counters.errors = 0;
  counters.rateLimited = 0;
  counters.cacheHits = 0;
  counters.cacheMisses = 0;
  perRoute.clear();
}
