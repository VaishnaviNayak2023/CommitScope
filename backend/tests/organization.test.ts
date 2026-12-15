import type { AxiosInstance } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { GithubService } from '../src/services/github.service.js';
import { assertOrganizationProfile } from '../src/services/analysis.service.js';
import { ApiError } from '../src/utils/apiError.js';
import { makeUser } from './helpers/fixtures.js';

function response<T>(data: T, status = 200, headers: Record<string, unknown> = {}) {
  return { data, status, headers };
}

describe('assertOrganizationProfile', () => {
  it('accepts Organization accounts and payloads without a type', () => {
    expect(() => assertOrganizationProfile(makeUser({ type: 'Organization' }), 'github')).not.toThrow();
    expect(() => assertOrganizationProfile(makeUser(), 'github')).not.toThrow();
  });

  it('rejects plain user accounts with a clear error', () => {
    try {
      assertOrganizationProfile(makeUser({ type: 'User' }), 'octocat');
      throw new Error('expected throw');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('GITHUB_ORG_NOT_FOUND');
      expect((error as ApiError).message).toContain('/u/octocat');
    }
  });
});

describe('GithubService organization endpoints', () => {
  it('fetches an organization profile from /orgs/:org', async () => {
    const get = vi.fn().mockResolvedValue(response(makeUser({ login: 'github', type: 'Organization' })));
    const service = new GithubService({ get } as unknown as AxiosInstance);

    const org = await service.getOrganization('github');
    expect(org.login).toBe('github');
    expect(get).toHaveBeenCalledWith('/orgs/github', expect.anything());
  });

  it('fetches public members and maps them through', async () => {
    const members = [
      { login: 'mona', id: 1, avatar_url: 'https://example.com/mona.png', html_url: 'https://github.com/mona' },
    ];
    const get = vi.fn().mockResolvedValue(response(members));
    const service = new GithubService({ get } as unknown as AxiosInstance);

    await expect(service.getOrganizationMembers('github')).resolves.toEqual(members);
    expect(get).toHaveBeenCalledWith('/orgs/github/public_members', expect.anything());
  });

  it('paginates public members up to 300 and deduplicates by id', async () => {
    const pageOf = (start: number, count: number) =>
      Array.from({ length: count }, (_, i) => ({
        login: `member-${start + i}`,
        id: start + i,
        avatar_url: 'https://example.com/a.png',
        html_url: `https://github.com/member-${start + i}`,
      }));
    const get = vi.fn(async (_path: string, config: { params: { page: number } }) => {
      if (config.params.page === 1) return response(pageOf(1, 100));
      if (config.params.page === 2) return response([...pageOf(101, 99), pageOf(1, 1)[0]]);
      return response(pageOf(201, 10));
    });
    const service = new GithubService({ get } as unknown as AxiosInstance);

    const members = await service.getOrganizationMembers('github');
    expect(members).toHaveLength(209);
    expect(new Set(members.map((m) => m.id)).size).toBe(209);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('maps a missing organization to GITHUB_ORG_NOT_FOUND', async () => {
    const get = vi.fn().mockRejectedValue({
      isAxiosError: true,
      message: 'Request failed with status code 404',
      response: { status: 404, headers: {}, data: { message: 'Not Found' } },
    });
    const service = new GithubService({ get } as unknown as AxiosInstance);

    const error = await service.getOrganization('no-such-org').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('GITHUB_ORG_NOT_FOUND');
  });
});
