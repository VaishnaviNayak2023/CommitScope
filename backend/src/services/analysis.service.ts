import type { AnalyticsResult, ProfileView } from '../types/analytics.js';
import type { GithubEvent, GithubRepo, GithubUser } from '../types/github.js';
import { ApiError } from '../utils/apiError.js';
import { mapRepository } from '../utils/mappers.js';
import { logger } from '../utils/logger.js';
import { calculateAccountAge, calculateProfileCompleteness, buildAnalytics } from './analytics.service.js';
import { githubService, type LanguageFetchResult } from './github.service.js';

export interface AnalysisMeta {
  repositoriesTruncated: boolean;
  languagesPartial: boolean;
  languageWarnings: string[];
  eventWarning: string | null;
  githubTokenConfigured: boolean;
  repositoryCount: number;
}

export interface AnalysisBundle {
  profile: GithubUser;
  profileView: ProfileView;
  repositories: ReturnType<typeof mapRepository>[];
  rawRepositories: GithubRepo[];
  analytics: AnalyticsResult;
  languages: LanguageFetchResult;
  meta: AnalysisMeta;
}

function mapProfile(profile: GithubUser): ProfileView {
  return {
    login: profile.login,
    id: profile.id,
    name: profile.name ?? null,
    avatarUrl: profile.avatar_url,
    bio: profile.bio ?? null,
    location: profile.location ?? null,
    company: profile.company ?? null,
    blog: profile.blog || null,
    twitterUsername: profile.twitter_username ?? null,
    htmlUrl: profile.html_url,
    publicRepos: profile.public_repos,
    publicGists: profile.public_gists,
    followers: profile.followers,
    following: profile.following,
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
    accountAge: calculateAccountAge(profile.created_at),
    completeness: calculateProfileCompleteness(profile),
  };
}

/**
 * Single aggregation entry point. Profile, repositories and events are fetched
 * in parallel, then repository languages are resolved from the repository list.
 * All upstream calls are cached, deduplicated and ETag-aware in GithubService,
 * so dashboard sub-pages reuse the same data without extra GitHub requests.
 */
export async function analyzeUser(username: string): Promise<AnalysisBundle> {
  const [profile, repoResult, eventsOutcome] = await Promise.all([
    githubService.getProfile(username),
    githubService.getRepositories(username, 3),
    githubService
      .getPublicEvents(username)
      .then((events) => ({ ok: true as const, events }))
      .catch((error: unknown) => ({ ok: false as const, error })),
  ]);

  let events: GithubEvent[] = [];
  let eventWarning: string | null = null;

  if (eventsOutcome.ok) {
    events = eventsOutcome.events;
  } else {
    const error = eventsOutcome.error;
    if (error instanceof ApiError && error.code === 'GITHUB_USER_NOT_FOUND') throw error;
    eventWarning =
      'Recent public events could not be loaded from GitHub. The activity view is empty and the recent-activity score component is treated as unavailable; this is not evidence of inactivity.';
    logger.warn(
      { username, code: error instanceof ApiError ? error.code : 'UNKNOWN' },
      'Degrading analysis because the public events feed failed',
    );
  }

  const languages = await githubService.getLanguagesForRepositories(
    username,
    repoResult.repositories,
  );

  const analytics = buildAnalytics({
    profile,
    repositories: repoResult.repositories,
    languageResults: languages.results,
    languageMeta: {
      reposConsidered: languages.reposConsidered,
      reposSkipped: languages.reposSkipped,
      partial: languages.partial,
      warnings: languages.warnings,
    },
    events,
    repositoriesTruncated: repoResult.truncated,
    eventWarning: eventWarning ?? undefined,
  });

  return {
    profile,
    profileView: mapProfile(profile),
    repositories: repoResult.repositories.map(mapRepository),
    rawRepositories: repoResult.repositories,
    analytics,
    languages,
    meta: {
      repositoriesTruncated: repoResult.truncated,
      languagesPartial: languages.partial,
      languageWarnings: languages.warnings,
      eventWarning,
      githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN),
      repositoryCount: repoResult.repositories.length,
    },
  };
}

export function mapProfileView(profile: GithubUser): ProfileView {
  return mapProfile(profile);
}
