// Rate limiter with two backends:
//
//   1. Distributed (default in production): a fixed-window counter in Upstash
//      Redis, shared across every replica. Enabled automatically when
//      UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set. Uses the
//      REST API over fetch(), so there is no npm dependency to add.
//   2. In-memory token bucket: the fallback for local dev / single instance,
//      and the safety net if Redis is unreachable. Behind a load balancer this
//      only limits per-pod, which is why the Redis backend exists.
//
// Prefer rateLimitAsync(); the synchronous rateLimit() is the in-memory core
// and remains for callers that cannot await.

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
}

interface Bucket {
  tokens: number;
  last: number;
}

// On globalThis so every route bundle shares one bucket map — otherwise each
// Next.js route enforces its limit against a private copy of the state.
const globalStore = globalThis as unknown as { __subtrackRateBuckets?: Map<string, Bucket> };
const buckets = (globalStore.__subtrackRateBuckets ??= new Map<string, Bucket>());

export interface RateLimitOptions {
  /** Bucket capacity (max burst). */
  limit?: number;
  /** Tokens refilled per second (sustained rate). */
  refillPerSec?: number;
}

export function rateLimit(key: string, opts: RateLimitOptions = {}): RateLimitResult {
  const limit = opts.limit ?? 60;
  const refill = opts.refillPerSec ?? 1;
  const now = Date.now();

  const bucket = buckets.get(key) ?? { tokens: limit, last: now };
  const elapsed = (now - bucket.last) / 1000;
  bucket.tokens = Math.min(limit, bucket.tokens + elapsed * refill);
  bucket.last = now;

  let allowed = false;
  if (bucket.tokens >= 1) {
    bucket.tokens -= 1;
    allowed = true;
  }
  buckets.set(key, bucket);

  const retryAfterSec = allowed ? 0 : Math.ceil((1 - bucket.tokens) / refill);
  return { allowed, limit, remaining: Math.floor(bucket.tokens), retryAfterSec };
}

const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
export const distributedRateLimitEnabled = Boolean(redisUrl && redisToken);

/**
 * Rate-limit `key`, using Redis when configured and falling back to the
 * in-memory limiter otherwise (or if Redis errors). The window length is
 * derived from the token-bucket options so `limit` requests are allowed per
 * ~`limit / refillPerSec` seconds — the same sustained rate, enforced globally.
 */
export async function rateLimitAsync(
  key: string,
  opts: RateLimitOptions = {},
): Promise<RateLimitResult> {
  if (!distributedRateLimitEnabled) return rateLimit(key, opts);

  const limit = opts.limit ?? 60;
  const refill = opts.refillPerSec ?? 1;
  const windowSec = Math.max(1, Math.round(limit / refill));

  try {
    // Pipeline: INCR the window counter, then set its TTL only if unset (NX) so
    // the window starts on the first request and expires cleanly.
    const res = await fetch(`${redisUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', `rl:${key}`],
        ['EXPIRE', `rl:${key}`, String(windowSec), 'NX'],
      ]),
      // Never let the limiter itself hang a request.
      signal: AbortSignal.timeout(1000),
    });

    if (!res.ok) throw new Error(`Upstash HTTP ${res.status}`);
    const body = (await res.json()) as Array<{ result?: number; error?: string }>;
    const count = body?.[0]?.result;
    if (typeof count !== 'number') throw new Error('Unexpected Upstash response');

    const remaining = Math.max(0, limit - count);
    const allowed = count <= limit;
    return {
      allowed,
      limit,
      remaining,
      retryAfterSec: allowed ? 0 : windowSec,
    };
  } catch (err) {
    // Fail over to the in-memory limiter so a Redis blip degrades gracefully
    // (still per-pod limited) instead of taking the endpoint down.
    if (process.env.NODE_ENV !== 'test') {
      console.warn('rate-limit: Redis backend unavailable, using in-memory fallback:', err);
    }
    return rateLimit(key, opts);
  }
}

/** Best-effort client identifier from proxy headers, for per-caller limiting. */
export function clientKey(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'local';
}
