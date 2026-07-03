// In-memory token-bucket rate limiter.
//
// Good enough for a single instance and for local dev. In production behind a
// load balancer you'd back this with Redis/Upstash (shared across replicas) or
// a DynamoDB table with a TTL — the interface below stays the same. See
// ARCHITECTURE.md.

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

/** Best-effort client identifier from proxy headers, for per-caller limiting. */
export function clientKey(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'local';
}
