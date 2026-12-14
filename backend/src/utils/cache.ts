interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/** Small in-process TTL cache used for GitHub responses. */
export class TtlCache<T> {
  private store = new Map<string, CacheEntry<T>>();
  private sweeper: NodeJS.Timeout | null;

  constructor(
    private readonly defaultTtlMs: number,
    private readonly maxEntries = 500,
  ) {
    this.sweeper = setInterval(() => this.sweep(), Math.max(defaultTtlMs, 60_000));
    this.sweeper.unref?.();
  }

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  peek(key: string): T | undefined {
    return this.store.get(key)?.value;
  }

  set(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    if (this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  private sweep(): void {
    const now = Date.now();
    for (const [key, entry] of this.store) {
      if (entry.expiresAt <= now) this.store.delete(key);
    }
  }

  stop(): void {
    if (this.sweeper) clearInterval(this.sweeper);
    this.sweeper = null;
  }
}
