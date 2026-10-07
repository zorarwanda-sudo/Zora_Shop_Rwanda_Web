// High-Performance In-Memory Cache for Next.js Serverless & Route Handlers
// Drastically speeds up repetitive database queries with configurable TTL and auto-invalidation.

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

declare global {
  var __memoryCacheStore: Map<string, CacheEntry<any>> | undefined;
}

const cacheStore = global.__memoryCacheStore || new Map<string, CacheEntry<any>>();
if (process.env.NODE_ENV !== 'production') {
  global.__memoryCacheStore = cacheStore;
}

/**
 * Retrieve cached item if valid
 */
export function cacheGet<T>(key: string): T | null {
  const entry = cacheStore.get(key);
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    cacheStore.delete(key);
    return null;
  }

  return entry.data as T;
}

/**
 * Set cached item with TTL in seconds (default: 60s)
 */
export function cacheSet<T>(key: string, data: T, ttlSeconds: number = 60): void {
  const expiresAt = Date.now() + ttlSeconds * 1000;
  cacheStore.set(key, { data, expiresAt });
}

/**
 * Invalidate specific key or keys matching prefix
 */
export function cacheInvalidate(prefix?: string): void {
  if (!prefix) {
    cacheStore.clear();
    return;
  }
  for (const key of Array.from(cacheStore.keys())) {
    if (key.startsWith(prefix)) {
      cacheStore.delete(key);
    }
  }
}

/**
 * Wrapper for async functions with caching
 */
export async function withCache<T>(
  key: string,
  ttlSeconds: number,
  fetchFn: () => Promise<T>
): Promise<T> {
  const cached = cacheGet<T>(key);
  if (cached !== null) {
    return cached;
  }

  const fresh = await fetchFn();
  cacheSet(key, fresh, ttlSeconds);
  return fresh;
}
