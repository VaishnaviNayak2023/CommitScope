import type { AxiosInstance } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { GithubService } from '../src/services/github.service.js';
import { ApiError } from '../src/utils/apiError.js';
import { daysAgo, makeRepo, makeUser } from './helpers/fixtures.js';

type GetMock = ReturnType<typeof vi.fn>;

function createService(get: GetMock): GithubService {
  return new GithubService({ get } as unknown as AxiosInstance);
}

function response<T>(data: T, status = 200, headers: Record<string, unknown> = {}) {
  return { data, status, headers };
}

async function expectApiError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error('Expected the promise to reject with an ApiError');
}

describe('GithubService.getProfile', () => {
  it('caches successful responses', async () => {
    const user = makeUser();
    const get = vi.fn().mockResolvedValue(response(user));
    const service = createService(get);

    const first = await service.getProfile('octocat');
    const second = await service.getProfile('octocat');

    expect(get).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);
  });

  it('deduplicates concurrent in-flight requests', async () => {
    let resolveRequest: (value: unknown) => void = () => undefined;
    const pending = new Promise((resolve) => {
      resolveRequest = resolve;
    });
    const get = vi.fn().mockReturnValue(pending);
    const service = createService(get);

    const first = service.getProfile('octocat');
    const second = service.getProfile('octocat');

    resolveRequest(response(makeUser()));
    const [a, b] = await Promise.all([first, second]);

    expect(get).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
  });

  it('maps a 404 to a user-not-found API error', async () => {
    const get = vi.fn().mockRejectedValue({
      isAxiosError: true,
      message: 'Request failed with status code 404',
      response: { status: 404, headers: {}, data: { message: 'Not Found' } },
    });
    const service = createService(get);

    const error = await expectApiError(service.getProfile('ghost-user'));

    expect(error.statusCode).toBe(404);
    expect(error.code).toBe('GITHUB_USER_NOT_FOUND');
    expect(error.message).toContain('ghost-user');
  });

  it('retries transient network failures once before succeeding', async () => {
    const get = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }))
      .mockResolvedValueOnce(response(makeUser()));
    const service = createService(get);

    const user = await service.getProfile('octocat');

    expect(user.login).toBe('octocat');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('surfaces exhausted rate limits without retrying', async () => {
    const reset = Math.floor(Date.now() / 1000) + 60;
    const get = vi.fn().mockRejectedValue({
      isAxiosError: true,
      message: 'Forbidden',
      response: {
        status: 403,
        headers: {
          'x-ratelimit-limit': '60',
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': String(reset),
          'x-ratelimit-used': '60',
        },
        data: { message: 'API rate limit exceeded' },
      },
    });
    const service = createService(get);

    const error = await expectApiError(service.getProfile('octocat'));

    expect(error.statusCode).toBe(429);
    expect(error.code).toBe('GITHUB_RATE_LIMITED');
    expect(get).toHaveBeenCalledTimes(1);
    expect((error.details as { resetAt: string }).resetAt).toBe(new Date(reset * 1000).toISOString());
  });
});

describe('GithubService.getRepositories', () => {
  it('paginates until a short page and deduplicates repository ids', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => makeRepo({ id: index + 1 }));
    const secondPage = Array.from({ length: 20 }, (_, index) => makeRepo({ id: 101 + index }));
    secondPage[0] = makeRepo({ id: 1, name: 'duplicate' });

    const get = vi.fn(async (_path: string, config: { params: { page: number } }) =>
      response(config.params.page === 1 ? firstPage : secondPage),
    );
    const service = createService(get);

    const result = await service.getRepositories('octocat', 3);

    expect(result.pagesFetched).toBe(2);
    expect(result.truncated).toBe(false);
    expect(result.repositories).toHaveLength(119);
    expect(new Set(result.repositories.map((repo) => repo.id)).size).toBe(119);
  });

  it('stops after the first short page', async () => {
    const get = vi.fn().mockResolvedValue(response(Array.from({ length: 5 }, (_, i) => makeRepo({ id: i }))));
    const service = createService(get);

    const result = await service.getRepositories('octocat', 3);

    expect(result.pagesFetched).toBe(1);
    expect(result.repositories).toHaveLength(5);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('reports truncation when every page is full', async () => {
    const get = vi.fn(async (_path: string, config: { params: { page: number } }) =>
      response(
        Array.from({ length: 100 }, (_, index) =>
          makeRepo({ id: (config.params.page - 1) * 100 + index + 1 }),
        ),
      ),
    );
    const service = createService(get);

    const result = await service.getRepositories('octocat', 2);

    expect(result.pagesFetched).toBe(2);
    expect(result.repositories).toHaveLength(200);
    expect(result.truncated).toBe(true);
  });
});

describe('GithubService.getLanguagesForRepositories', () => {
  const repositories = [
    makeRepo({ id: 1, name: 'alpha', full_name: 'octocat/alpha', fork: false, archived: false }),
    makeRepo({ id: 2, name: 'beta', full_name: 'octocat/beta', fork: false, archived: false }),
    makeRepo({ id: 3, name: 'forked', full_name: 'octocat/forked', fork: true }),
    makeRepo({ id: 4, name: 'archived', full_name: 'octocat/archived', archived: true }),
  ];

  it('excludes forked and archived repositories', async () => {
    const get = vi.fn(async (path: string) =>
      response(path.includes('/alpha/') ? { TypeScript: 100 } : { Python: 50 }),
    );
    const service = createService(get);

    const result = await service.getLanguagesForRepositories('octocat', repositories);

    expect(result.reposConsidered).toBe(2);
    expect(result.reposAnalyzed).toBe(2);
    expect(result.reposSkipped).toBe(0);
    expect(result.partial).toBe(false);
    expect(result.results.map((entry) => entry.repo).sort()).toEqual(['alpha', 'beta']);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('degrades gracefully when one language request fails', async () => {
    const get = vi.fn(async (path: string) => {
      if (path.includes('/beta/')) {
        throw {
          isAxiosError: true,
          message: 'Not Found',
          response: { status: 404, headers: {}, data: {} },
        };
      }
      return response({ TypeScript: 100 });
    });
    const service = createService(get);

    const result = await service.getLanguagesForRepositories('octocat', repositories);

    expect(result.reposAnalyzed).toBe(1);
    expect(result.reposSkipped).toBe(1);
    expect(result.partial).toBe(true);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('caps the number of analyzed repositories', async () => {
    const many = Array.from({ length: 10 }, (_, index) =>
      makeRepo({ id: 100 + index, name: `repo-${index}`, full_name: `octocat/repo-${index}` }),
    );
    const get = vi.fn().mockResolvedValue(response({ TypeScript: 1 }));
    const service = createService(get);

    const result = await service.getLanguagesForRepositories('octocat', many, 3);

    expect(result.reposConsidered).toBe(3);
    expect(result.reposAnalyzed).toBe(3);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('defaults to a smaller sample cap without a GitHub token (quota conservation)', async () => {
    const many = Array.from({ length: 20 }, (_, index) =>
      makeRepo({ id: 200 + index, name: `repo-${index}`, full_name: `octocat/repo-${index}` }),
    );
    const get = vi.fn().mockResolvedValue(response({ TypeScript: 1 }));
    const service = createService(get);

    const result = await service.getLanguagesForRepositories('octocat', many);

    // Test env has no GITHUB_TOKEN: cap is the anonymous limit (12), and the
    // reduction is disclosed as a warning.
    expect(result.reposConsidered).toBeLessThan(many.length);
    expect(result.reposConsidered).toBe(12);
    expect(result.warnings.some((warning) => warning.includes('capped at 12'))).toBe(true);
  });

  it('propagates a rate limit failure when no language data was collected', async () => {
    const get = vi.fn().mockRejectedValue({
      isAxiosError: true,
      message: 'Forbidden',
      response: {
        status: 403,
        headers: {
          'x-ratelimit-limit': '60',
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 60),
          'x-ratelimit-used': '60',
        },
        data: {},
      },
    });
    const service = createService(get);

    const error = await expectApiError(
      service.getLanguagesForRepositories('octocat', repositories.slice(0, 1)),
    );

    expect(error.code).toBe('GITHUB_RATE_LIMITED');
  });
});

describe('GithubService.checkRateLimit', () => {
  it('returns the core rate limit when available', async () => {
    const core = { limit: 5000, remaining: 4999, reset: 123, used: 1 };
    const get = vi.fn().mockResolvedValue(response({ resources: { core } }));
    const service = createService(get);

    await expect(service.checkRateLimit()).resolves.toEqual(core);
  });

  it('returns null instead of throwing when the check fails', async () => {
    const get = vi.fn().mockRejectedValue(new Error('network down'));
    const service = createService(get);

    await expect(service.checkRateLimit()).resolves.toBeNull();
  });
});

describe('fixtures sanity', () => {
  it('produces repositories with recent timestamps', () => {
    const repo = makeRepo({ pushed_at: daysAgo(1) });
    expect(Date.parse(repo.pushed_at as string)).toBeLessThan(Date.now());
  });
});
