import { afterEach, describe, expect, it } from 'vitest';
import {
  HybridCacheStore,
  MemoryCacheStore,
  createCacheStore,
  type CacheStore,
  type RedisLikeClient,
} from '../src/utils/cache.js';

class FakeRedis implements RedisLikeClient {
  isReady = false;
  readonly store = new Map<string, string>();
  private readonly sets = new Map<string, Set<string>>();
  private readonly listeners = new Map<string, Array<(...args: unknown[]) => void>>();

  on(event: string, listener: (...args: unknown[]) => void): unknown {
    const existing = this.listeners.get(event) ?? [];
    existing.push(listener);
    this.listeners.set(event, existing);
    return this;
  }

  async connect(): Promise<void> {
    this.isReady = true;
  }

  async quit(): Promise<void> {
    this.isReady = false;
  }

  async get(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }

  async del(keys: string | string[]): Promise<void> {
    for (const key of Array.isArray(keys) ? keys : [keys]) this.store.delete(key);
  }

  async sadd(key: string, member: string): Promise<void> {
    const set = this.sets.get(key) ?? new Set<string>();
    set.add(member);
    this.sets.set(key, set);
  }

  async smembers(key: string): Promise<string[]> {
    return [...(this.sets.get(key) ?? [])];
  }
}

describe('MemoryCacheStore', () => {
  let cache: CacheStore<string> | null = null;

  afterEach(() => {
    cache?.stop();
    cache = null;
  });

  it('exposes the async cache contract over the TTL cache', async () => {
    cache = new MemoryCacheStore<string>(1000);
    expect(cache.backend).toBe('memory');
    expect(cache.redisConnected).toBe(false);

    await cache.set('key', 'value');
    await expect(cache.get('key')).resolves.toBe('value');
    await expect(cache.peek('key')).resolves.toBe('value');

    await cache.delete('key');
    await expect(cache.get('key')).resolves.toBeUndefined();
  });

  it('is selected when no REDIS_URL is configured', async () => {
    cache = createCacheStore<string>(1000, 10, { redisUrl: null });
    expect(cache.backend).toBe('memory');
  });
});

describe('HybridCacheStore', () => {
  let cache: CacheStore<string> | null = null;

  afterEach(() => {
    cache?.stop();
    cache = null;
  });

  it('writes through to Redis and reads through on a cold memory', async () => {
    const redis = new FakeRedis();
    const first = new HybridCacheStore<string>(60_000, 100, redis);
    cache = first;

    await first.set('profile:octocat', JSON.stringify({ login: 'octocat' }));
    expect(redis.store.size).toBeGreaterThan(0);

    const second = new HybridCacheStore<string>(60_000, 100, redis);
    await expect(second.get('profile:octocat')).resolves.toBe(JSON.stringify({ login: 'octocat' }));
    second.stop();
  });

  it('falls back to memory when Redis cannot connect', async () => {
    const redis = new FakeRedis();
    redis.connect = async () => {
      throw new Error('connection refused');
    };
    cache = new HybridCacheStore<string>(60_000, 100, redis);

    await cache.set('key', 'value');
    await expect(cache.get('key')).resolves.toBe('value');
    expect(cache.redisConnected).toBe(false);
  });

  it('clears both memory and registered Redis keys', async () => {
    const redis = new FakeRedis();
    cache = new HybridCacheStore<string>(60_000, 100, redis);

    await cache.set('a', '1');
    await cache.set('b', '2');
    await cache.clear();

    await expect(cache.get('a')).resolves.toBeUndefined();
    expect(redis.store.size).toBe(0);
  });
});
