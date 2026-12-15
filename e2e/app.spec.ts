import { expect, test, type Page, type Route } from '@playwright/test';

const SNAPSHOT_ID = 'a'.repeat(32);

function repositoryView() {
  return {
    id: 1,
    name: 'Hello-World',
    fullName: 'octocat/Hello-World',
    description: 'My first repository on GitHub',
    htmlUrl: 'https://github.com/octocat/Hello-World',
    homepage: null,
    language: 'JavaScript',
    stars: 42,
    forks: 5,
    openIssues: 1,
    watchers: 42,
    sizeKb: 128,
    createdAt: '2011-01-27T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    pushedAt: '2026-01-01T00:00:00Z',
    defaultBranch: 'main',
    archived: false,
    fork: false,
    topics: ['demo'],
    license: null,
    owner: { login: 'octocat', avatarUrl: 'https://github.com/octocat.png', htmlUrl: 'https://github.com/octocat' },
  };
}

function dashboardData() {
  const repo = repositoryView();
  return {
    profile: {
      login: 'octocat',
      id: 583231,
      name: 'The Octocat',
      avatarUrl: 'https://github.com/octocat.png',
      bio: 'GitHub mascot',
      location: 'San Francisco',
      company: '@github',
      blog: 'https://github.blog',
      twitterUsername: null,
      htmlUrl: 'https://github.com/octocat',
      publicRepos: 8,
      publicGists: 2,
      followers: 12000,
      following: 9,
      createdAt: '2011-01-25T18:44:36Z',
      updatedAt: '2026-01-01T00:00:00Z',
      type: 'User',
      accountAge: { createdAt: '2011-01-25T18:44:36Z', totalDays: 5400, years: 14, months: 10, days: 20, label: '14 years' },
      completeness: { percentage: 90, filled: 9, total: 10, missing: ['blog'] },
    },
    statistics: {
      total: 8,
      originals: 8,
      forks: 0,
      archived: 0,
      activeLast30Days: 2,
      activeLast90Days: 3,
      updatedLast180Days: 4,
      originalActiveRatio: 0.25,
      totalStars: 42,
      totalForks: 5,
      totalOpenIssues: 1,
      totalSizeKb: 512,
      averageStarsPerOriginal: 5.25,
      averageForksPerOriginal: 0.625,
      mostStarred: repo,
      mostForked: repo,
      recentlyUpdated: repo,
      followers: 12000,
      following: 9,
      publicRepos: 8,
    },
    score: {
      score: 72,
      grade: 'Strong',
      band: '60-79',
      confidence: 'high',
      confidenceLabel: 'High confidence',
      components: [],
      notes: [],
      methodology: { version: '1', summary: 'weighted', weights: [] },
    },
    insights: [],
    languages: {
      totalBytes: 1000,
      languages: [],
      byBytes: [
        {
          language: 'JavaScript',
          bytes: 1000,
          percentage: 100,
          repositories: 1,
          repositoryPercentage: 100,
        },
      ],
      byRepositoryCount: [],
      primaryLanguage: 'JavaScript',
      repositoriesAnalyzed: 1,
      repositoriesSkipped: 0,
      partial: false,
      warnings: [],
      diversity: { distinctLanguages: 1, normalizedEntropy: 0, level: 'Low' },
      methodologyNote: 'fixture',
    },
    activity: {
      windowDays: 90,
      totalEvents: 3,
      byType: [],
      pushes: 1,
      pullRequests: 0,
      issues: 0,
      repositoryCreations: 0,
      watches: 0,
      forks: 0,
      releases: 0,
      otherEvents: 0,
      commitsPushedLast30Days: 2,
      activeDaysLast30: 2,
      activeDaysLast90: 3,
      eventsLast7Days: 1,
      lastEventAt: '2026-01-01T00:00:00Z',
      mostActiveDay: { date: '2026-01-01', count: 2 },
      byDay: [{ date: '2026-01-01', count: 2 }],
      recentEvents: [],
      note: 'fixture',
      limitations: [],
    },
    contributions: {
      username: 'octocat',
      available: false,
      reason: 'Configure GITHUB_TOKEN to enable GraphQL contributions.',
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
    topRepositories: [repo],
    recentRepositories: [repo],
    limitations: ['Fixture data for browser tests.'],
    generatedAt: '2026-01-01T00:00:00.000Z',
    meta: {
      repositoriesTruncated: false,
      languagesPartial: false,
      languageWarnings: [],
      eventWarning: null,
      githubTokenConfigured: false,
      repositoryCount: 8,
    },
  };
}

async function fulfillJson(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

/**
 * Intercepts browser API calls with deterministic fixtures so E2E tests
 * exercise the real UI without depending on live GitHub rate limits.
 * The backend health test below uses the real API request context instead.
 */
async function installApiMocks(page: Page): Promise<void> {
  const dashboard = dashboardData();
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;

    if (path === '/api/auth/me') {
      await fulfillJson(route, { success: false, error: { code: 'UNAUTHORIZED', message: 'Sign in required.' } }, 401);
      return;
    }
    if (path === '/api/auth/github/status') {
      await fulfillJson(route, { success: true, data: { configured: false } });
      return;
    }
    if (path === '/api/github/octocat/dashboard') {
      await fulfillJson(route, { success: true, data: dashboard });
      return;
    }
    if (path === '/api/github/orgs/github/dashboard') {
      await fulfillJson(route, {
        success: true,
        data: {
          ...dashboard,
          profile: { ...dashboard.profile, login: 'github', name: 'GitHub', type: 'Organization' },
          members: [
            { login: 'mona', id: 1, avatarUrl: 'https://github.com/mona.png', htmlUrl: 'https://github.com/mona', type: 'User' },
            { login: 'hubot', id: 2, avatarUrl: 'https://github.com/hubot.png', htmlUrl: 'https://github.com/hubot', type: 'User' },
          ],
          memberCount: 2,
          memberWarning: null,
        },
      });
      return;
    }
    if (route.request().method() === 'POST' && path === '/api/snapshots') {
      await fulfillJson(
        route,
        {
          success: true,
          data: {
            snapshotId: SNAPSHOT_ID,
            username: 'octocat',
            generatedAt: '2026-01-01T00:00:00.000Z',
            createdAt: '2026-01-01T00:00:00.000Z',
            persistent: false,
            url: `/snapshots/${SNAPSHOT_ID}`,
          },
        },
        201,
      );
      return;
    }
    if (path === `/api/snapshots/${SNAPSHOT_ID}`) {
      await fulfillJson(route, {
        success: true,
        data: {
          snapshotId: SNAPSHOT_ID,
          username: 'octocat',
          generatedAt: '2026-01-01T00:00:00.000Z',
          createdAt: '2026-01-01T00:00:00.000Z',
          persistent: false,
          data: dashboard,
        },
      });
      return;
    }
    await fulfillJson(route, { success: false, error: { code: 'NOT_FOUND', message: 'Not mocked.' } }, 404);
  });
}

test.beforeEach(async ({ page }) => {
  await installApiMocks(page);
});

test('home page loads and validates usernames', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/GitHub Profile Analyzer/);
  await expect(page.getByRole('heading', { name: /GitHub Journey/ })).toBeVisible();

  await page.getByLabel('GitHub username').first().fill('-bad-name');
  await page.getByRole('button', { name: /analyze profile/i }).first().click();
  await expect(page.getByRole('alert').first()).toContainText(/letters, numbers and single hyphens/i);
});

test('dashboard renders analysis and can create a snapshot', async ({ page }) => {
  await page.goto('/u/octocat');
  await expect(page.getByRole('heading', { name: /The Octocat/ }).first()).toBeVisible();
  await expect(page.getByText('Total stars')).toBeVisible();
  await expect(page.getByText('Hello-World').first()).toBeVisible();
  await expect(page.getByText(/GraphQL contributions/).first()).toBeVisible();

  await page.getByRole('button', { name: /snapshot/i }).click();
  await expect(page.getByText(/snapshot created/i).first()).toBeVisible();
});

test('organization search navigates to the organization dashboard', async ({ page }) => {
  await page.goto('/org');
  await page.getByPlaceholder('Enter an organization login').fill('github');
  await page.getByRole('button', { name: /analyze organization/i }).click();
  await expect(page).toHaveURL(/\/org\/github$/);
  await expect(page.getByText('Public members').first()).toBeVisible();
  await expect(page.getByText('@mona')).toBeVisible();
});

test('snapshot page renders the frozen report', async ({ page }) => {
  await page.goto(`/snapshots/${SNAPSHOT_ID}`);
  await expect(page.getByText('Immutable snapshot').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: /The Octocat/ }).first()).toBeVisible();
  await expect(page.getByText('Top repositories in this snapshot')).toBeVisible();
});

test('language switcher translates the interface', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Language').selectOption('es');
  await expect(page.getByRole('link', { name: 'Analizar', exact: true })).toBeVisible();
  await expect(page.getByText(/Comprende tu/)).toBeVisible();
});

test('compare page loads', async ({ page }) => {
  await page.goto('/compare');
  await expect(page.getByRole('heading', { name: 'Compare two developers' })).toBeVisible();
});

test('unknown routes show the 404 page', async ({ page }) => {
  await page.goto('/this-page-does-not-exist');
  await expect(page.getByRole('heading', { name: 'This page wandered off' })).toBeVisible();
});

test('real backend health endpoint reports cache and feature status', async ({ request }) => {
  const response = await request.get('http://localhost:4000/api/health');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.data.status).toBe('ok');
  expect(body.data.cache).toBeTruthy();
  expect(typeof body.data.githubOauthConfigured).toBe('boolean');
});
