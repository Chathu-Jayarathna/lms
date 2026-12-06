interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Lightweight bounded in-memory TTL cache with LRU eviction order.
 * Designed to accelerate read-heavy endpoints in single-node or local deployments
 * without introducing external Redis dependencies.
 */
export class TtlCache<T = unknown> {
  private store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(options?: { maxEntries?: number; defaultTtlMs?: number }) {
    this.maxEntries = Math.max(10, options?.maxEntries ?? 250);
    this.defaultTtlMs = Math.max(1000, options?.defaultTtlMs ?? 30000);
  }

  get<V = T>(key: string): V | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    // Refresh insertion order for basic LRU eviction behavior
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value as unknown as V;
  }

  set(key: string, value: T, ttlMs?: number): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + (ttlMs ?? this.defaultTtlMs),
    });
  }

  invalidatePrefix(prefix: string): number {
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed++;
      }
    }
    return removed;
  }

  clear(): void {
    this.store.clear();
  }

  size(): number {
    return this.store.size;
  }
}

export const readCache = new TtlCache<unknown>({
  maxEntries: 300,
  defaultTtlMs: 30000,
});
