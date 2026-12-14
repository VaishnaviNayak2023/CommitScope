import { describe, expect, it } from 'vitest';
import {
  calculateAccountAge,
  calculateAverageStars,
  calculateLanguageDistribution,
  calculateProfileCompleteness,
  calculateRepositorySummary,
  calculateTotalForks,
  calculateTotalStars,
  analyzeActivity,
  buildAnalytics,
  generateDeveloperInsights,
  getTopRepositories,
} from '../src/services/analytics.service.js';
import { daysAgo, makeEvent, makeRepo, makeUser } from './helpers/fixtures.js';

describe('calculateAccountAge', () => {
  it('computes years, months and a readable label', () => {
    const age = calculateAccountAge('2020-01-01T00:00:00Z', new Date('2026-06-15T00:00:00Z'));

    expect(age.years).toBe(6);
    expect(age.months).toBe(5);
    expect(age.days).toBe(14);
    expect(age.totalDays).toBeGreaterThan(2000);
    expect(age.label).toBe('6 years, 5 months');
  });

  it('handles a recently created account', () => {
    const age = calculateAccountAge('2026-06-14T00:00:00Z', new Date('2026-06-15T00:00:00Z'));
    expect(age.totalDays).toBe(1);
    expect(age.label).toBe('1 day');
  });

  it('returns an unknown label for invalid or future dates', () => {
    expect(calculateAccountAge('not-a-date', new Date('2026-01-01T00:00:00Z')).label).toBe(
      'Unknown',
    );
    expect(calculateAccountAge('2030-01-01T00:00:00Z', new Date('2026-01-01T00:00:00Z')).label).toBe(
      'Unknown',
    );
  });
});

describe('calculateProfileCompleteness', () => {
  it('reports a full profile as complete', () => {
    const completeness = calculateProfileCompleteness(makeUser());
    expect(completeness.percentage).toBe(100);
    expect(completeness.filled).toBe(completeness.total);
    expect(completeness.missing).toEqual([]);
  });

  it('lists missing fields for a sparse profile', () => {
    const completeness = calculateProfileCompleteness(
      makeUser({
        avatar_url: '',
        name: null,
        bio: null,
        company: null,
        location: null,
        blog: null,
        twitter_username: null,
      }),
    );

    expect(completeness.filled).toBe(0);
    expect(completeness.percentage).toBe(0);
    expect(completeness.missing).toContain('Bio');
    expect(completeness.missing).toContain('Website');
  });
});

describe('calculateTotals', () => {
  it('sums stars and forks across all repositories', () => {
    const repositories = [
      makeRepo({ id: 1, stargazers_count: 10, forks_count: 2 }),
      makeRepo({ id: 2, stargazers_count: 5, forks_count: 3 }),
    ];

    expect(calculateTotalStars(repositories)).toBe(15);
    expect(calculateTotalForks(repositories)).toBe(5);
  });

  it('averages stars per original repository by default', () => {
    const repositories = [
      makeRepo({ id: 1, fork: false, stargazers_count: 10 }),
      makeRepo({ id: 2, fork: false, stargazers_count: 20 }),
      makeRepo({ id: 3, fork: true, stargazers_count: 1000 }),
    ];

    expect(calculateAverageStars(repositories)).toBe(15);
    expect(calculateAverageStars(repositories, true)).toBeCloseTo(343.33, 2);
  });
});

describe('calculateLanguageDistribution', () => {
  const results = [
    {
      repo: 'a',
      fullName: 'octocat/a',
      languages: { TypeScript: 800, CSS: 200 },
    },
    {
      repo: 'b',
      fullName: 'octocat/b',
      languages: { TypeScript: 500, Python: 500 },
    },
  ];

  it('separates byte share from repository share', () => {
    const analysis = calculateLanguageDistribution(results);
    const typescript = analysis.languages.find((language) => language.language === 'TypeScript');
    const python = analysis.languages.find((language) => language.language === 'Python');

    expect(analysis.totalBytes).toBe(2000);
    expect(analysis.primaryLanguage).toBe('TypeScript');
    expect(typescript).toMatchObject({
      bytes: 1300,
      percentage: 65,
      repositories: 2,
      repositoryPercentage: 100,
    });
    expect(python).toMatchObject({
      bytes: 500,
      percentage: 25,
      repositories: 1,
      repositoryPercentage: 50,
    });
    expect(analysis.byRepositoryCount[0].language).toBe('TypeScript');
    expect(analysis.diversity.distinctLanguages).toBe(3);
    expect(analysis.diversity.level).toBe('Moderate');
  });

  it('reflects partial metadata and warnings', () => {
    const analysis = calculateLanguageDistribution(results, {
      reposConsidered: 3,
      reposSkipped: 1,
      partial: true,
      warnings: ['one language request failed'],
    });

    expect(analysis.repositoriesAnalyzed).toBe(2);
    expect(analysis.repositoriesSkipped).toBe(1);
    expect(analysis.partial).toBe(true);
    expect(analysis.warnings).toEqual(['one language request failed']);
    expect(analysis.methodologyNote).toMatch(/forked and archived repositories are excluded/i);
  });

  it('handles an empty result set without dividing by zero', () => {
    const analysis = calculateLanguageDistribution([]);
    expect(analysis.totalBytes).toBe(0);
    expect(analysis.languages).toEqual([]);
    expect(analysis.primaryLanguage).toBeNull();
    expect(analysis.diversity.normalizedEntropy).toBe(0);
    expect(analysis.diversity.level).toBe('Low');
  });
});

describe('calculateRepositorySummary', () => {
  const now = new Date();
  const repositories = [
    makeRepo({
      id: 1,
      name: 'alpha',
      full_name: 'octocat/alpha',
      fork: false,
      archived: false,
      stargazers_count: 100,
      forks_count: 20,
      open_issues_count: 5,
      size: 1000,
      pushed_at: daysAgo(10),
    }),
    makeRepo({
      id: 2,
      name: 'beta',
      full_name: 'octocat/beta',
      fork: false,
      archived: false,
      stargazers_count: 50,
      forks_count: 10,
      open_issues_count: 0,
      size: 0,
      pushed_at: daysAgo(200),
    }),
    makeRepo({
      id: 3,
      name: 'gamma',
      full_name: 'octocat/gamma',
      fork: true,
      archived: false,
      stargazers_count: 10,
      forks_count: 0,
      open_issues_count: 0,
      size: 0,
      pushed_at: daysAgo(1),
    }),
    makeRepo({
      id: 4,
      name: 'delta',
      full_name: 'octocat/delta',
      fork: false,
      archived: true,
      stargazers_count: 0,
      forks_count: 0,
      open_issues_count: 0,
      size: 0,
      pushed_at: daysAgo(365),
    }),
  ];

  it('computes composition, recency and popularity metrics', () => {
    const summary = calculateRepositorySummary(repositories, now);

    expect(summary.total).toBe(4);
    expect(summary.originals).toBe(3);
    expect(summary.forks).toBe(1);
    expect(summary.archived).toBe(1);
    expect(summary.activeLast30Days).toBe(2);
    expect(summary.activeLast90Days).toBe(2);
    expect(summary.updatedLast180Days).toBe(2);
    expect(summary.originalActiveRatio).toBe(0.333);
    expect(summary.totalStars).toBe(160);
    expect(summary.totalForks).toBe(30);
    expect(summary.totalOpenIssues).toBe(5);
    expect(summary.totalSizeKb).toBe(1000);
    expect(summary.averageStarsPerOriginal).toBe(50);
    expect(summary.averageForksPerOriginal).toBe(10);
    expect(summary.mostStarred?.name).toBe('alpha');
    expect(summary.mostForked?.name).toBe('alpha');
    expect(summary.recentlyUpdated?.name).toBe('gamma');
  });

  it('handles an empty repository list', () => {
    const summary = calculateRepositorySummary([], now);
    expect(summary.total).toBe(0);
    expect(summary.originalActiveRatio).toBe(0);
    expect(summary.averageStarsPerOriginal).toBe(0);
    expect(summary.mostStarred).toBeNull();
  });
});

describe('analyzeActivity', () => {
  const now = new Date();
  const events = [
    makeEvent({
      id: '1',
      type: 'PushEvent',
      created_at: daysAgo(1),
      payload: { ref: 'refs/heads/main', distinct_size: 3, size: 3 },
    }),
    makeEvent({ id: '2', type: 'PullRequestEvent', created_at: daysAgo(2) }),
    makeEvent({ id: '3', type: 'IssuesEvent', created_at: daysAgo(3) }),
    makeEvent({
      id: '4',
      type: 'CreateEvent',
      created_at: daysAgo(5),
      payload: { ref_type: 'repository', ref: 'new-repo' },
    }),
    makeEvent({ id: '5', type: 'ForkEvent', created_at: daysAgo(6) }),
    makeEvent({ id: '6', type: 'ReleaseEvent', created_at: daysAgo(7) }),
    makeEvent({ id: '7', type: 'WatchEvent', created_at: daysAgo(40) }),
    makeEvent({
      id: '8',
      type: 'PushEvent',
      created_at: daysAgo(35),
      payload: { ref: 'refs/heads/main', distinct_size: 4, size: 4 },
    }),
  ];

  it('counts only what the public feed contains', () => {
    const activity = analyzeActivity(events, now);

    expect(activity.totalEvents).toBe(8);
    expect(activity.pushes).toBe(2);
    expect(activity.pullRequests).toBe(1);
    expect(activity.issues).toBe(1);
    expect(activity.repositoryCreations).toBe(1);
    expect(activity.watches).toBe(1);
    expect(activity.forks).toBe(1);
    expect(activity.releases).toBe(1);
    expect(activity.otherEvents).toBe(0);
    expect(activity.commitsPushedLast30Days).toBe(3);
    expect(activity.activeDaysLast30).toBe(6);
    expect(activity.activeDaysLast90).toBe(8);
    expect(activity.eventsLast7Days).toBe(6);
    expect(activity.byDay).toHaveLength(30);
    expect(activity.recentEvents.length).toBe(8);
    expect(activity.lastEventAt).not.toBeNull();
    expect(activity.mostActiveDay?.count).toBe(1);
  });

  it('sorts event type counts descending', () => {
    const activity = analyzeActivity(events, now);
    expect(activity.byType[0]).toMatchObject({ type: 'push', count: 2 });
    for (let index = 1; index < activity.byType.length; index += 1) {
      expect(activity.byType[index - 1].count).toBeGreaterThanOrEqual(activity.byType[index].count);
    }
  });

  it('documents limitations and never fabricates a contribution calendar', () => {
    const activity = analyzeActivity(events, now);
    expect(activity.note).toMatch(/limited recent feed/i);
    expect(activity.limitations.join(' ')).toMatch(/not a cumulative contribution calendar/i);
    expect(activity.limitations.join(' ')).toMatch(/private repository activity is not visible/i);
  });

  it('returns an empty but honest analysis with no events', () => {
    const activity = analyzeActivity([], now);
    expect(activity.totalEvents).toBe(0);
    expect(activity.activeDaysLast30).toBe(0);
    expect(activity.byDay).toEqual([]);
    expect(activity.lastEventAt).toBeNull();
    expect(activity.mostActiveDay).toBeNull();
    expect(activity.note).toMatch(/limited recent feed/i);
  });
});

describe('getTopRepositories', () => {
  const now = new Date();
  const repositories = [
    makeRepo({
      id: 1,
      name: 'recent',
      full_name: 'octocat/recent',
      stargazers_count: 0,
      forks_count: 0,
      open_issues_count: 0,
      pushed_at: daysAgo(1),
    }),
    makeRepo({
      id: 2,
      name: 'popular',
      full_name: 'octocat/popular',
      stargazers_count: 1,
      forks_count: 0,
      open_issues_count: 0,
      pushed_at: daysAgo(400),
    }),
  ];

  it('orders by stars when requested', () => {
    const top = getTopRepositories(repositories, 5, 'stars', now);
    expect(top[0].name).toBe('popular');
  });

  it('orders by recency-weighted engagement when requested', () => {
    const top = getTopRepositories(repositories, 5, 'engagement', now);
    expect(top[0].name).toBe('recent');
  });
});

describe('buildAnalytics', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const profile = makeUser();
  const repositories = [
    makeRepo({
      id: 1,
      name: 'alpha',
      full_name: 'octocat/alpha',
      stargazers_count: 50,
      forks_count: 5,
      pushed_at: daysAgo(3),
    }),
    makeRepo({
      id: 2,
      name: 'beta',
      full_name: 'octocat/beta',
      stargazers_count: 5,
      forks_count: 1,
      language: 'Python',
      pushed_at: daysAgo(20),
    }),
  ];
  const languageResults = [
    { repo: 'alpha', fullName: 'octocat/alpha', languages: { TypeScript: 900 } },
    { repo: 'beta', fullName: 'octocat/beta', languages: { Python: 100 } },
  ];
  const events = [
    makeEvent({ id: 'e1', type: 'PushEvent', created_at: daysAgo(1) }),
    makeEvent({ id: 'e2', type: 'PullRequestEvent', created_at: daysAgo(2) }),
  ];

  it('produces a coherent analytics result from raw GitHub data', () => {
    const analytics = buildAnalytics({
      profile,
      repositories,
      languageResults,
      languageMeta: {},
      events,
      now,
    });

    expect(analytics.username).toBe('octocat');
    expect(analytics.generatedAt).toBe(now.toISOString());
    expect(analytics.score.score).toBeGreaterThanOrEqual(0);
    expect(analytics.score.score).toBeLessThanOrEqual(100);
    expect(analytics.repositories.total).toBe(2);
    expect(analytics.languages.primaryLanguage).toBe('TypeScript');
    expect(analytics.activity.totalEvents).toBe(2);
    expect(analytics.topRepositories[0].name).toBe('alpha');
    expect(analytics.insights.length).toBeGreaterThan(0);
    expect(analytics.limitations.length).toBeGreaterThan(0);
    expect(analytics.limitations.join(' ')).toMatch(/up to 300/);
    expect(new Set(analytics.limitations).size).toBe(analytics.limitations.length);
  });

  it('adds the truncation note only when repositories were truncated', () => {
    const untruncated = buildAnalytics({
      profile,
      repositories,
      languageResults,
      languageMeta: {},
      events,
      now,
    });
    const truncated = buildAnalytics({
      profile,
      repositories,
      languageResults,
      languageMeta: {},
      events,
      now,
      repositoriesTruncated: true,
    });

    expect(untruncated.limitations.join(' ')).not.toMatch(/truncated at 300/);
    expect(truncated.limitations.join(' ')).toMatch(/truncated at 300/);
  });

  it('includes an event warning in limitations when the feed failed', () => {
    const analytics = buildAnalytics({
      profile,
      repositories,
      languageResults,
      languageMeta: {},
      events: [],
      now,
      eventWarning: 'Events feed unavailable.',
    });

    expect(analytics.limitations).toContain('Events feed unavailable.');
  });
});

describe('generateDeveloperInsights', () => {
  it('explicitly marks missing activity as unavailable rather than zero activity', () => {
    const now = new Date();
    const profile = makeUser();
    const repositories = [makeRepo({ id: 1, stargazers_count: 5 })];
    const analytics = buildAnalytics({
      profile,
      repositories,
      languageResults: [
        { repo: 'repo-1', fullName: 'octocat/repo-1', languages: { TypeScript: 100 } },
      ],
      languageMeta: {},
      events: [],
      now,
    });

    const activityInsight = analytics.insights.find((insight) => insight.key === 'activity');
    expect(activityInsight).toBeDefined();
    expect(activityInsight?.tone).toBe('caution');
    expect(activityInsight?.description).toMatch(/no activity has been inferred or fabricated/i);

    const insights = generateDeveloperInsights({
      profile,
      repositories,
      summary: analytics.repositories,
      languages: analytics.languages,
      activity: analytics.activity,
      score: analytics.score,
      accountAge: calculateAccountAge(profile.created_at, now),
    });

    expect(insights.some((insight) => insight.key === 'followers')).toBe(true);
  });
});
