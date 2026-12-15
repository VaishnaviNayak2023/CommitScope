import { createClient } from 'redis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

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

  keys(): string[] {
    return [...this.store.keys()];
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

/**
 * Async cache contract used by services. Implementations: in-memory (default)
 * and a Redis-backed write-through/read-through cache that falls back to
 * memory whenever Redis is not configured or unreachable, so a Redis outage
 * never breaks public analysis.
 */
export interface CacheStore<T> {
  get(key: string): Promise<T | undefined>;
  peek(key: string): Promise<T | undefined>;
  set(key: string, value: T, ttlMs?: number): Promise<void>;
  delete(key: string): Promise<void>;
  clear(): Promise<void>;
  stop(): void;
  readonly backend: 'redis' | 'memory';
  readonly redisConnected: boolean;
}

/** Minimal structural subset of a node-redis client (enables fakes in tests). */
export interface RedisLikeClient {
  isReady?: boolean;
  connect(): Promise<unknown>;
  quit(): Promise<unknown>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, options?: { EX?: number }): Promise<unknown>;
  del(keys: string | string[]): Promise<unknown>;
  sadd(key: string, member: string): Promise<unknown>;
  smembers(key: string): Promise<string[]>;
  on(event: string, listener: (...args: unknown[]) => void): unknown;
}

const REDIS_KEY_PREFIX = 'gpa:cache';
const REDIS_UNAVAILABLE_COOLDOWN_MS = 30_000;

export class MemoryCacheStore<T> implements CacheStore<T> {
  readonly backend = 'memory' as const;
  readonly redisConnected = false;
  private readonly inner: TtlCache<T>;

  constructor(defaultTtlMs: number, maxEntries = 500) {
    this.inner = new TtlCache<T>(defaultTtlMs, maxEntries);
  }

  async get(key: string): Promise<T | undefined> {
    return this.inner.get(key);
  }

  async peek(key: string): Promise<T | undefined> {
    return this.inner.peek(key);
  }

  async set(key: string, value: T, ttlMs?: number): Promise<void> {
    this.inner.set(key, value, ttlMs);
  }

  async delete(key: string): Promise<void> {
    this.inner.delete(key);
  }

  async clear(): Promise<void> {
    this.inner.clear();
  }

  stop(): void {
    this.inner.stop();
  }
}

/**
 * Memory-first cache with Redis persistence. Writes go to both stores;
 * reads fall through to Redis on a memory miss and re-populate memory.
 * Any Redis failure degrades silently to memory-only operation.
 */
export class HybridCacheStore<T> implements CacheStore<T> {
  readonly backend = 'redis' as const;
  private readonly memory: TtlCache<T>;
  private readonly client: RedisLikeClient | null;
  private connecting: Promise<boolean> | null = null;
  private unavailableUntil = 0;
  private warnedUnavailable = false;

  constructor(
    defaultTtlMs: number,
    maxEntries = 500,
    client: RedisLikeClient | null = null,
  ) {
    this.memory = new TtlCache<T>(defaultTtlMs, maxEntries);
    this.client = client;
    if (this.client) {
      this.client.on('error', (error) => {
        this.unavailableUntil = Date.now() + REDIS_UNAVAILABLE_COOLDOWN_MS;
        if (!this.warnedUnavailable) {
          this.warnedUnavailable = true;
          logger.warn({ err: error }, 'Redis cache error - falling back to in-memory cache');
        }
      });
    }
  }

  get redisConnected(): boolean {
    return Boolean(this.client?.isReady);
  }

  private fullKey(key: string): string {
    return `${REDIS_KEY_PREFIX}:${key}`;
  }

  private async ensureRedis(): Promise<boolean> {
    if (!this.client) return false;
    if (this.client.isReady) return true;
    if (Date.now() < this.unavailableUntil) return false;
    if (!this.connecting) {
      this.connecting = this.client
        .connect()
        .then(() => true)
        .catch((error: unknown) => {
          this.unavailableUntil = Date.now() + REDIS_UNAVAILABLE_COOLDOWN_MS;
          if (!this.warnedUnavailable) {
            this.warnedUnavailable = true;
            logger.warn({ err: error }, 'Redis cache unavailable - falling back to in-memory cache');
          }
          return false;
        })
        .finally(() => {
          this.connecting = null;
        });
    }
    return this.connecting;
  }

  async get(key: string): Promise<T | undefined> {
    const memoryHit = this.memory.get(key);
    if (memoryHit !== undefined) return memoryHit;

    if (!(await this.ensureRedis()) || !this.client) return undefined;
    try {
      const raw = await this.client.get(this.fullKey(key));
      if (raw === null) return undefined;
      const value = JSON.parse(raw) as T;
      this.memory.set(key, value);
      return value;
    } catch {
      this.unavailableUntil = Date.now() + REDIS_UNAVAILABLE_COOLDOWN_MS;
      return undefined;
    }
  }

  async peek(key: string): Promise<T | undefined> {
    const memoryHit = this.memory.peek(key);
    if (memoryHit !== undefined) return memoryHit;
    if (!(await this.ensureRedis()) || !this.client) return undefined;
    try {
      const raw = await this.client.get(this.fullKey(key));
      return raw === null ? undefined : (JSON.parse(raw) as T);
    } catch {
      return undefined;
    }
  }

  async set(key: string, value: T, ttlMs?: number): Promise<void> {
    this.memory.set(key, value, ttlMs);
    if (!(await this.ensureRedis()) || !this.client) return;
    if (ttlMs !== undefined && ttlMs <= 0) return;
    const effectiveTtl = ttlMs ?? 300_000;
    try {
      await this.client.set(this.fullKey(key), JSON.stringify(value), {
        EX: Math.max(1, Math.ceil(effectiveTtl / 1000)),
      });
      await this.client.sadd(`${REDIS_KEY_PREFIX}:__keys__`, this.fullKey(key));
    } catch {
      this.unavailableUntil = Date.now() + REDIS_UNAVAILABLE_COOLDOWN_MS;
    }
  }

  async delete(key: string): Promise<void> {
    this.memory.delete(key);
    if (!(await this.ensureRedis()) || !this.client) return;
    try {
      await this.client.del(this.fullKey(key));
    } catch {
      this.unavailableUntil = Date.now() + REDIS_UNAVAILABLE_COOLDOWN_MS;
    }
  }

  async clear(): Promise<void> {
    const memoryKeys = this.memory.keys();
    this.memory.clear();
    if (!(await this.ensureRedis()) || !this.client) return;
    try {
      const registered = await this.client.smembers(`${REDIS_KEY_PREFIX}:__keys__`);
      const targets = [...new Set([...registered, ...memoryKeys.map((key) => this.fullKey(key))])];
      if (targets.length > 0) await this.client.del(targets);
    } catch {
      this.unavailableUntil = Date.now() + REDIS_UNAVAILABLE_COOLDOWN_MS;
    }
  }

  stop(): void {
    this.memory.stop();
    if (this.client) {
      void this.client.quit().catch(() => undefined);
    }
  }
}

export interface CacheStoreOptions {
  redisUrl?: string | null;
  client?: RedisLikeClient | null;
}

/**
 * Creates the cache store for `REDIS_URL` when configured, otherwise a purely
 * in-memory store. An explicit client can be injected (tests, custom setups).
 */
export function createCacheStore<T>(
  defaultTtlMs: number,
  maxEntries = 500,
  options: CacheStoreOptions = {},
): CacheStore<T> {
  if (options.client) {
    return new HybridCacheStore<T>(defaultTtlMs, maxEntries, options.client);
  }
  const redisUrl = options.redisUrl ?? env.REDIS_URL;
  if (!redisUrl) {
    return new MemoryCacheStore<T>(defaultTtlMs, maxEntries);
  }
  const client = createClient({ url: redisUrl }) as unknown as RedisLikeClient;
  return new HybridCacheStore<T>(defaultTtlMs, maxEntries, client);
}
