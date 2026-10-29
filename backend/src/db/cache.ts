interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cacheStore = new Map<string, CacheEntry<any>>();

export function cacheGet<T>(key: string): T | null {
  const entry = cacheStore.get(key);
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    cacheStore.delete(key);
    return null;
  }

  return entry.data as T;
}

export function cacheSet<T>(key: string, data: T, ttlSeconds: number = 60): void {
  const expiresAt = Date.now() + ttlSeconds * 1000;
  cacheStore.set(key, { data, expiresAt });
}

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
