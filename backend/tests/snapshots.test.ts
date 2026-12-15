import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import type { AnalysisBundle } from '../src/services/analysis.service.js';
import {
  clearMemorySnapshots,
  createSnapshotFromBundle,
  generateSnapshotId,
  getSnapshot,
} from '../src/services/snapshot.service.js';

function fakeBundle(): AnalysisBundle {
  return {
    profile: {} as AnalysisBundle['profile'],
    profileView: {
      login: 'octocat',
      id: 1,
      name: 'The Octocat',
      avatarUrl: 'https://example.com/a.png',
      bio: null,
      location: null,
      company: null,
      blog: null,
      twitterUsername: null,
      htmlUrl: 'https://github.com/octocat',
      publicRepos: 8,
      publicGists: 2,
      followers: 1200,
      following: 9,
      createdAt: '2011-01-25T18:44:36Z',
      updatedAt: '2026-01-01T00:00:00Z',
      accountAge: { createdAt: '2011-01-25T18:44:36Z', totalDays: 1, years: 0, months: 0, days: 1, label: '1 day' },
      completeness: { percentage: 100, filled: 1, total: 1, missing: [] },
    },
    repositories: [],
    rawRepositories: [],
    analytics: {
      username: 'octocat',
      generatedAt: '2026-12-15T00:00:00.000Z',
      repositories: {} as AnalysisBundle['analytics']['repositories'],
      languages: {} as AnalysisBundle['analytics']['languages'],
      activity: {} as AnalysisBundle['analytics']['activity'],
      score: {} as AnalysisBundle['analytics']['score'],
      insights: [],
      topRepositories: [],
      topByEngagement: [],
      limitations: [],
    },
    languages: {} as AnalysisBundle['languages'],
    contributions: {
      username: 'octocat',
      available: false,
      reason: 'no token',
      period: 'last-year',
      totalCommitContributions: null,
      totalIssueContributions: null,
      totalPullRequestContributions: null,
      totalPullRequestReviewContributions: null,
      totalRepositoriesWithContributions: null,
      calendarTotalContributions: null,
      calendarActiveDays: null,
      repositoriesContributedTo: [],
      limitations: [],
    },
    meta: {
      repositoriesTruncated: false,
      languagesPartial: false,
      languageWarnings: [],
      eventWarning: null,
      githubTokenConfigured: false,
      repositoryCount: 0,
    },
  };
}

describe('snapshot ids', () => {
  it('generates unique 32-char hex ids', () => {
    const a = generateSnapshotId();
    const b = generateSnapshotId();
    expect(a).toMatch(/^[a-f0-9]{32}$/);
    expect(b).toMatch(/^[a-f0-9]{32}$/);
    expect(a).not.toBe(b);
  });
});

describe('snapshot store', () => {
  afterEach(() => clearMemorySnapshots());

  it('stores an immutable copy: mutating returned data does not affect the snapshot', async () => {
    const created = await createSnapshotFromBundle(fakeBundle());
    expect(created.persistent).toBe(false);
    expect(created.generatedAt).toBe('2026-12-15T00:00:00.000Z');

    created.data.profile.login = 'tampered';
    const fetched = await getSnapshot(created.snapshotId);
    expect(fetched.data.profile.login).toBe('octocat');

    fetched.data.profile.login = 'tampered-again';
    const fetchedAgain = await getSnapshot(created.snapshotId);
    expect(fetchedAgain.data.profile.login).toBe('octocat');
  });

  it('rejects unknown snapshot ids with 404', async () => {
    const error = await getSnapshot('a'.repeat(32)).catch((e: unknown) => e);
    expect((error as { statusCode?: number }).statusCode).toBe(404);
  });
});

describe('snapshot API validation', () => {
  it('rejects creation with an invalid username', async () => {
    const response = await request(app).post('/api/snapshots').send({ username: '-bad-' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects malformed snapshot ids', async () => {
    const response = await request(app).get('/api/snapshots/not-a-valid-id');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 for a well-formed but unknown snapshot id', async () => {
    const response = await request(app).get(`/api/snapshots/${'b'.repeat(32)}`);
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
