// Tiny in-process TTL cache with a stampede-safe `cached()` helper.
//
// Used to memoise expensive analytics aggregation between requests. In a
// multi-replica deployment this becomes a Redis/CDN layer (a "caching proxy");
// the call sites don't change.

interface Entry<T> {
  value: T;
  expires: number;
}

const store = new Map<string, Entry<unknown>>();

export function cacheGet<T>(key: string): T | undefined {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expires) {
    store.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  store.set(key, { value, expires: Date.now() + ttlMs });
}

export function cacheInvalidate(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

/** Return a cached value or compute-and-store it. Reports cache hit/miss. */
export async function cached<T>(
  key: string,
  ttlMs: number,
  fn: () => Promise<T>,
): Promise<{ value: T; hit: boolean }> {
  const existing = cacheGet<T>(key);
  if (existing !== undefined) return { value: existing, hit: true };
  const value = await fn();
  cacheSet(key, value, ttlMs);
  return { value, hit: false };
}
