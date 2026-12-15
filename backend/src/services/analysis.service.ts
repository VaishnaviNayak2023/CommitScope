import type { AnalyticsResult, ProfileView } from '../types/analytics.js';
import type { GithubEvent, GithubOrgMember, GithubRepo, GithubUser, GraphqlContributions } from '../types/github.js';
import { ApiError } from '../utils/apiError.js';
import { mapRepository } from '../utils/mappers.js';
import { logger } from '../utils/logger.js';
import { calculateAccountAge, calculateProfileCompleteness, buildAnalytics } from './analytics.service.js';
import { githubService, type LanguageFetchResult } from './github.service.js';
import { githubGraphqlService, unavailableContributions } from './graphql.service.js';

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
  contributions: GraphqlContributions;
  meta: AnalysisMeta;
}

export interface OrgAnalysisBundle extends AnalysisBundle {
  organization: GithubUser;
  members: GithubOrgMember[];
  memberWarning: string | null;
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
  const [profile, repoResult, eventsOutcome, contributionsOutcome] = await Promise.all([
    githubService.getProfile(username),
    githubService.getRepositories(username, 3),
    githubService
      .getPublicEvents(username)
      .then((events) => ({ ok: true as const, events }))
      .catch((error: unknown) => ({ ok: false as const, error })),
    githubGraphqlService
      .fetchContributions(username)
      .then((contributions) => ({ ok: true as const, contributions }))
      .catch(() => ({ ok: false as const, contributions: unavailableContributions(username, 'GitHub GraphQL contribution analysis could not be completed.') })),
  ]);

  const contributions = contributionsOutcome.contributions;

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
    contributions,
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

/**
 * Verifies that a GitHub account is an organization. GitHub sometimes omits
 * `type` in trimmed payloads, so only an explicit non-Organization type is
 * rejected.
 */
export function assertOrganizationProfile(profile: GithubUser, org: string): void {
  if (profile.type && profile.type !== 'Organization') {
    throw new ApiError(
      404,
      `"${org}" is a GitHub user account, not an organization. Analyze it at /u/${org}.`,
      'GITHUB_ORG_NOT_FOUND',
    );
  }
}

/**
 * Organization/team analysis. Reuses the full user analysis pipeline (the
 * GitHub REST API serves organizations through the same user endpoints) and
 * adds the organization's public members.
 */
export async function analyzeOrganization(org: string): Promise<OrgAnalysisBundle> {
  const organization = await githubService.getOrganization(org);
  assertOrganizationProfile(organization, org);

  const [bundle, membersOutcome] = await Promise.all([
    analyzeUser(org),
    githubService
      .getOrganizationMembers(org)
      .then((members) => ({ ok: true as const, members }))
      .catch((error: unknown) => ({ ok: false as const, error })),
  ]);

  let members: GithubOrgMember[] = [];
  let memberWarning: string | null = null;
  if (membersOutcome.ok) {
    members = membersOutcome.members;
  } else {
    memberWarning =
      'Public organization members could not be loaded. Membership may be private or the GitHub request failed; repository analysis is unaffected.';
    logger.warn(
      { org, code: membersOutcome.error instanceof ApiError ? membersOutcome.error.code : 'UNKNOWN' },
      'Degrading organization analysis because public members failed',
    );
  }

  return { ...bundle, organization, members, memberWarning };
}

export interface DashboardViewData {
  profile: ProfileView;
  statistics: ReturnType<typeof buildAnalytics>['repositories'] & {
    followers: number;
    following: number;
    publicRepos: number;
  };
  score: AnalyticsResult['score'];
  insights: AnalyticsResult['insights'];
  languages: AnalyticsResult['languages'];
  activity: AnalyticsResult['activity'];
  contributions: GraphqlContributions;
  topRepositories: AnalyticsResult['topRepositories'];
  recentRepositories: AnalysisBundle['repositories'];
  limitations: string[];
  generatedAt: string;
  meta: AnalysisMeta;
}

/** Builds the dashboard response shape shared by controllers and snapshots. */
export function buildDashboardData(bundle: AnalysisBundle): DashboardViewData {
  const recentRepositories = [...bundle.repositories]
    .sort((a, b) => Date.parse(b.pushedAt ?? b.updatedAt) - Date.parse(a.pushedAt ?? a.updatedAt))
    .slice(0, 6);

  return {
    profile: bundle.profileView,
    statistics: {
      followers: bundle.profileView.followers,
      following: bundle.profileView.following,
      publicRepos: bundle.profileView.publicRepos,
      ...bundle.analytics.repositories,
    },
    score: bundle.analytics.score,
    insights: bundle.analytics.insights,
    languages: bundle.analytics.languages,
    activity: bundle.analytics.activity,
    contributions: bundle.contributions,
    topRepositories: bundle.analytics.topRepositories,
    recentRepositories,
    limitations: bundle.analytics.limitations,
    generatedAt: bundle.analytics.generatedAt,
    meta: bundle.meta,
  };
}
