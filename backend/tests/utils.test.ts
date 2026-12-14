import { afterEach, describe, expect, it } from 'vitest';
import { TtlCache } from '../src/utils/cache.js';
import { ApiError } from '../src/utils/apiError.js';
import { mapRepository, normalizeUsername, safeNumber } from '../src/utils/mappers.js';
import { makeRepo } from './helpers/fixtures.js';

describe('TtlCache', () => {
  let cache: TtlCache<string> | null = null;

  afterEach(() => {
    cache?.stop();
    cache = null;
  });

  it('stores and retrieves values until they expire', () => {
    cache = new TtlCache<string>(1000);
    cache.set('key', 'value');

    expect(cache.get('key')).toBe('value');
    expect(cache.peek('key')).toBe('value');

    cache.set('expired', 'value', -1);
    // peek intentionally ignores expiry so ETag revalidation can inspect stale entries.
    expect(cache.peek('expired')).toBe('value');
    expect(cache.get('expired')).toBeUndefined();
    expect(cache.peek('expired')).toBeUndefined();
  });

  it('evicts the oldest entry when the capacity is reached', () => {
    cache = new TtlCache<string>(1000, 2);
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3');

    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe('2');
    expect(cache.get('c')).toBe('3');
  });

  it('supports deletion and clearing', () => {
    cache = new TtlCache<string>(1000);
    cache.set('a', '1');
    cache.set('b', '2');

    cache.delete('a');
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe('2');

    cache.clear();
    expect(cache.get('b')).toBeUndefined();
  });
});

describe('ApiError', () => {
  it('preserves status, code and details', () => {
    const error = new ApiError(409, 'Already exists', 'CONFLICT', { field: 'email' });
    expect(error.statusCode).toBe(409);
    expect(error.code).toBe('CONFLICT');
    expect(error.message).toBe('Already exists');
    expect(error.details).toEqual({ field: 'email' });
  });

  it('provides semantic factories', () => {
    expect(ApiError.badRequest().statusCode).toBe(400);
    expect(ApiError.unauthorized().statusCode).toBe(401);
    expect(ApiError.forbidden().statusCode).toBe(403);
    expect(ApiError.notFound().statusCode).toBe(404);
    expect(ApiError.conflict().statusCode).toBe(409);
    expect(ApiError.tooManyRequests().statusCode).toBe(429);
    expect(ApiError.serviceUnavailable().statusCode).toBe(503);
    expect(ApiError.serviceUnavailable().code).toBe('SERVICE_UNAVAILABLE');
  });
});

describe('mappers', () => {
  it('safeNumber only accepts finite numbers', () => {
    expect(safeNumber(42)).toBe(42);
    expect(safeNumber('42')).toBe(0);
    expect(safeNumber(Number.NaN)).toBe(0);
    expect(safeNumber(Number.POSITIVE_INFINITY)).toBe(0);
    expect(safeNumber(undefined, 7)).toBe(7);
  });

  it('normalizes usernames', () => {
    expect(normalizeUsername('  OctoCat ')).toBe('octocat');
  });

  it('maps raw repositories into the API repository view', () => {
    const repo = makeRepo({
      name: 'alpha',
      full_name: 'octocat/alpha',
      description: null,
      homepage: '',
      language: null,
      license: { key: 'other', name: 'Other', spdx_id: 'NOASSERTION' },
      topics: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'],
      stargazers_count: 12,
    });

    const view = mapRepository(repo);

    expect(view.description).toBeNull();
    expect(view.homepage).toBeNull();
    expect(view.language).toBeNull();
    expect(view.license).toBeNull();
    expect(view.topics).toHaveLength(8);
    expect(view.stars).toBe(12);
    expect(view.defaultBranch).toBe(repo.default_branch);
    expect(view.owner.login).toBe(repo.owner.login);
  });

  it('defaults missing owner data and branches', () => {
    const repo = makeRepo({
      owner: undefined as never,
      default_branch: '',
      topics: undefined,
      license: null,
    });

    const view = mapRepository(repo);

    expect(view.owner).toEqual({ login: '', avatarUrl: '', htmlUrl: '' });
    expect(view.defaultBranch).toBe('main');
    expect(view.topics).toEqual([]);
    expect(view.license).toBeNull();
  });
});
