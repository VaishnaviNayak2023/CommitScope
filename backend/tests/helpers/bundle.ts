import type { AnalysisBundle } from '../../src/services/analysis.service.js';
import { mapProfileView } from '../../src/services/analysis.service.js';
import { buildAnalytics } from '../../src/services/analytics.service.js';
import { mapRepository } from '../../src/utils/mappers.js';
import { daysAgo, makeEvent, makeRepo, makeUser } from './fixtures.js';

/**
 * Builds a realistic analysis bundle from fixtures so report and service tests
 * exercise the same shapes the live GitHub pipeline produces.
 */
export function makeAnalysisBundle(): AnalysisBundle {
  const profile = makeUser({ login: 'octocat', name: 'The Octocat' });
  const repositories = [
    makeRepo({
      id: 1,
      name: 'alpha',
      full_name: 'octocat/alpha',
      description: 'Primary, "flagship" repository',
      stargazers_count: 420,
      forks_count: 90,
      open_issues_count: 4,
      size: 2048,
      language: 'TypeScript',
      pushed_at: daysAgo(3),
      topics: ['typescript', 'cli'],
    }),
    makeRepo({
      id: 2,
      name: 'beta',
      full_name: 'octocat/beta',
      description: '=SUM(A1:A2)',
      stargazers_count: 36,
      forks_count: 5,
      open_issues_count: 0,
      size: 512,
      language: 'Python',
      pushed_at: daysAgo(40),
      topics: [],
    }),
    makeRepo({
      id: 3,
      name: 'gamma',
      full_name: 'octocat/gamma',
      description: null,
      fork: true,
      stargazers_count: 2,
      forks_count: 0,
      open_issues_count: 0,
      size: 128,
      language: 'JavaScript',
      pushed_at: daysAgo(10),
      topics: [],
    }),
  ];

  const languageResults = [
    { repo: 'alpha', fullName: 'octocat/alpha', languages: { TypeScript: 7000, CSS: 1000 } },
    { repo: 'beta', fullName: 'octocat/beta', languages: { Python: 1500 } },
  ];

  const events = [
    makeEvent({
      id: 'e1',
      type: 'PushEvent',
      created_at: daysAgo(1),
      payload: { ref: 'refs/heads/main', distinct_size: 3, size: 3 },
    }),
    makeEvent({
      id: 'e2',
      type: 'PullRequestEvent',
      created_at: daysAgo(2),
      payload: { action: 'opened', pull_request: { number: 12, title: 'Improve docs' } },
    }),
  ];

  const analytics = buildAnalytics({
    profile,
    repositories,
    languageResults,
    languageMeta: { reposConsidered: 2, reposSkipped: 0, partial: false, warnings: [] },
    events,
  });

  return {
    profile,
    profileView: mapProfileView(profile),
    repositories: repositories.map(mapRepository),
    rawRepositories: repositories,
    analytics,
    languages: {
      results: languageResults,
      reposConsidered: 2,
      reposAnalyzed: 2,
      reposSkipped: 0,
      partial: false,
      warnings: [],
    },
    meta: {
      repositoriesTruncated: false,
      languagesPartial: false,
      languageWarnings: [],
      eventWarning: null,
      githubTokenConfigured: false,
      repositoryCount: repositories.length,
    },
  };
}
