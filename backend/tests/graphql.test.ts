import type { AxiosInstance } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import {
  GithubGraphqlService,
  mapGraphqlContributions,
} from '../src/services/graphql.service.js';

const payload = {
  data: {
    user: {
      login: 'octocat',
      contributionsCollection: {
        totalCommitContributions: 120,
        totalIssueContributions: 10,
        totalPullRequestContributions: 25,
        totalPullRequestReviewContributions: 4,
        totalRepositoriesWithContributions: 6,
        contributionCalendar: {
          totalContributions: 159,
          weeks: [
            { contributionDays: 3, firstDay: '2026-01-04', lastDay: '2026-01-10' },
            { contributionDays: 5, firstDay: '2026-01-11', lastDay: '2026-01-17' },
          ],
        },
      },
      repositoriesContributedTo: {
        nodes: [{ nameWithOwner: 'octocat/hello' }, { nameWithOwner: 'hubot/world' }],
      },
    },
  },
};

describe('mapGraphqlContributions', () => {
  it('maps totals and sums calendar active days from weekly contributionDays', () => {
    const result = mapGraphqlContributions('octocat', payload);
    expect(result.available).toBe(true);
    expect(result.totalCommitContributions).toBe(120);
    expect(result.totalPullRequestContributions).toBe(25);
    expect(result.calendarTotalContributions).toBe(159);
    expect(result.calendarActiveDays).toBe(8);
    expect(result.repositoriesContributedTo).toEqual(['octocat/hello', 'hubot/world']);
    expect(result.reason).toBeNull();
  });

  it('returns an unavailable result (never fabricated zeros) without a user payload', () => {
    const result = mapGraphqlContributions('ghost', { data: { user: null } });
    expect(result.available).toBe(false);
    expect(result.totalCommitContributions).toBeNull();
    expect(result.calendarActiveDays).toBeNull();
    expect(result.reason).toContain('did not return');
  });
});

describe('GithubGraphqlService', () => {
  it('reports unavailable without any authorization token', async () => {
    const service = new GithubGraphqlService({ post: vi.fn() } as unknown as AxiosInstance);
    const result = await service.fetchContributions('octocat');
    expect(result.available).toBe(false);
    expect(result.reason).toContain('requires authorization');
  });

  it('posts the contributions query with the configured token', async () => {
    const post = vi.fn().mockResolvedValue({ data: payload });
    const service = new GithubGraphqlService({ post } as unknown as AxiosInstance, 'test-token');

    const result = await service.fetchContributions('octocat');

    expect(result.available).toBe(true);
    expect(result.totalCommitContributions).toBe(120);
    const [url, body, config] = post.mock.calls[0] as [string, { variables: { login: string } }, { headers: Record<string, string> }];
    expect(url).toBe('/graphql');
    expect(body.variables.login).toBe('octocat');
    expect(config.headers.Authorization).toBe('Bearer test-token');
  });

  it('degrades to unavailable when the GraphQL request fails', async () => {
    const post = vi.fn().mockRejectedValue(new Error('boom'));
    const service = new GithubGraphqlService({ post } as unknown as AxiosInstance, 'test-token');

    const result = await service.fetchContributions('octocat');
    expect(result.available).toBe(false);
    expect(result.reason).toContain('could not be completed');
  });
});
