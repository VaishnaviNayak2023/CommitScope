import type {
  AccountAge,
  ActivityAnalysis,
  AnalyticsResult,
  CompareUser,
  EventTypeCount,
  EventView,
  Insight,
  LanguageAnalysis,
  LanguageStat,
  ProfileCompleteness,
  RepositorySummary,
  RepositoryView,
} from '../types/analytics.js';
import type { GithubEvent, GithubRepo, GithubUser } from '../types/github.js';
import { mapRepository, safeNumber } from '../utils/mappers.js';
import { calculateActivityScore } from './scoring.service.js';

const DAY_MS = 86_400_000;
export const ACTIVITY_WINDOW_DAYS = 90;
const EVENT_PAGE_LIMIT_NOTE =
  'GitHub\u2019s public events API exposes a limited recent feed (at most 300 events, typically about 90 days). It is not a complete contribution history and may omit private activity.';

export interface LanguageInput {
  repo: string;
  fullName: string;
  languages: Record<string, number>;
}

interface LanguageMeta {
  reposConsidered?: number;
  reposSkipped?: number;
  partial?: boolean;
  warnings?: string[];
}

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function parseDate(value: string | null | undefined): number {
  if (!value) return Number.NaN;
  return Date.parse(value);
}

function daysSince(value: string | null | undefined, now: Date): number | null {
  const timestamp = parseDate(value);
  if (Number.isNaN(timestamp)) return null;
  return (now.getTime() - timestamp) / DAY_MS;
}

function isWithinDays(value: string | null | undefined, days: number, now: Date): boolean {
  const diff = daysSince(value, now);
  return diff !== null && diff >= 0 && diff <= days;
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function calculateTotalStars(repositories: GithubRepo[]): number {
  return repositories.reduce((sum, repo) => sum + safeNumber(repo.stargazers_count), 0);
}

export function calculateTotalForks(repositories: GithubRepo[]): number {
  return repositories.reduce((sum, repo) => sum + safeNumber(repo.forks_count), 0);
}

export function calculateAverageStars(repositories: GithubRepo[], includeForks = false): number {
  const scoped = includeForks ? repositories : repositories.filter((repo) => !repo.fork);
  if (scoped.length === 0) return 0;
  return round(calculateTotalStars(scoped) / scoped.length, 2);
}

export function calculateAccountAge(createdAt: string, now = new Date()): AccountAge {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime()) || created.getTime() > now.getTime()) {
    return { createdAt, totalDays: 0, years: 0, months: 0, days: 0, label: 'Unknown' };
  }

  const totalDays = Math.floor((now.getTime() - created.getTime()) / DAY_MS);

  let years = now.getUTCFullYear() - created.getUTCFullYear();
  let months = now.getUTCMonth() - created.getUTCMonth();
  let days = now.getUTCDate() - created.getUTCDate();

  if (days < 0) {
    months -= 1;
    const previousMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
    days += previousMonth.getUTCDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} year${years === 1 ? '' : 's'}`);
  if (months > 0) parts.push(`${months} month${months === 1 ? '' : 's'}`);
  if (years === 0 && parts.length === 0) parts.push(`${Math.max(days, 0)} day${days === 1 ? '' : 's'}`);

  return {
    createdAt,
    totalDays,
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    label: parts.join(', ') || 'Less than a day',
  };
}

export function calculateProfileCompleteness(profile: GithubUser): ProfileCompleteness {
  const fields: Array<{ label: string; present: boolean }> = [
    { label: 'Avatar', present: Boolean(profile.avatar_url) },
    { label: 'Display name', present: Boolean(profile.name?.trim()) },
    { label: 'Bio', present: Boolean(profile.bio?.trim()) },
    { label: 'Company', present: Boolean(profile.company?.trim()) },
    { label: 'Location', present: Boolean(profile.location?.trim()) },
    { label: 'Website', present: Boolean(profile.blog?.trim()) },
    { label: 'Social handle', present: Boolean(profile.twitter_username?.trim()) },
  ];

  const filled = fields.filter((field) => field.present).length;
  return {
    percentage: Math.round((filled / fields.length) * 100),
    filled,
    total: fields.length,
    missing: fields.filter((field) => !field.present).map((field) => field.label),
  };
}

/**
 * Builds language metrics from per-repository language byte maps.
 * Byte share and repository share are intentionally separate measures and
 * must not be presented as interchangeable.
 */
export function calculateLanguageDistribution(
  results: LanguageInput[],
  meta: LanguageMeta = {},
): LanguageAnalysis {
  const bytesByLanguage = new Map<string, number>();
  const reposByLanguage = new Map<string, Set<string>>();
  let totalBytes = 0;

  for (const result of results) {
    for (const [language, bytes] of Object.entries(result.languages ?? {})) {
      const value = safeNumber(bytes);
      if (value <= 0) continue;
      totalBytes += value;
      bytesByLanguage.set(language, (bytesByLanguage.get(language) ?? 0) + value);
      const set = reposByLanguage.get(language) ?? new Set<string>();
      set.add(result.fullName);
      reposByLanguage.set(language, set);
    }
  }

  const repositoriesAnalyzed = results.length;
  const languages: LanguageStat[] = [...bytesByLanguage.entries()]
    .map(([language, bytes]) => {
      const repositories = reposByLanguage.get(language)?.size ?? 0;
      return {
        language,
        bytes,
        percentage: totalBytes > 0 ? round((bytes / totalBytes) * 100, 2) : 0,
        repositories,
        repositoryPercentage:
          repositoriesAnalyzed > 0 ? round((repositories / repositoriesAnalyzed) * 100, 1) : 0,
      };
    })
    .sort((a, b) => b.bytes - a.bytes);

  const byRepositoryCount = [...languages].sort(
    (a, b) => b.repositories - a.repositories || b.bytes - a.bytes,
  );

  let entropy = 0;
  for (const stat of languages) {
    const probability = stat.bytes / totalBytes;
    if (probability > 0) entropy -= probability * Math.log(probability);
  }
  const normalizedEntropy =
    totalBytes > 0 ? round(Math.min(1, entropy / Math.log(8)) * 100, 1) : 0;

  const diversityLevel: LanguageAnalysis['diversity']['level'] =
    normalizedEntropy >= 80
      ? 'Very high'
      : normalizedEntropy >= 55
        ? 'High'
        : normalizedEntropy >= 30
          ? 'Moderate'
          : 'Low';

  const distinctLanguages = languages.length;

  return {
    totalBytes,
    languages,
    byBytes: languages,
    byRepositoryCount,
    primaryLanguage: languages[0]?.language ?? null,
    repositoriesAnalyzed,
    repositoriesSkipped: meta.reposSkipped ?? 0,
    partial: Boolean(meta.partial),
    warnings: meta.warnings ?? [],
    diversity: {
      distinctLanguages,
      normalizedEntropy,
      level: diversityLevel,
    },
    methodologyNote:
      'Byte distribution is calculated from GitHub\u2019s repository languages endpoint. Repository counts measure how many analyzed original repositories contain a language. Forked and archived repositories are excluded. Up to 40 of the most relevant original repositories are analyzed to respect GitHub rate limits.',
  };
}

export function calculateRepositorySummary(
  repositories: GithubRepo[],
  now = new Date(),
): RepositorySummary {
  const originals = repositories.filter((repo) => !repo.fork);
  const forks = repositories.length - originals.length;
  const archived = repositories.filter((repo) => repo.archived).length;

  const active30 = repositories.filter((repo) =>
    isWithinDays(repo.pushed_at ?? repo.updated_at, 30, now),
  ).length;
  const active90 = repositories.filter((repo) =>
    isWithinDays(repo.pushed_at ?? repo.updated_at, 90, now),
  ).length;
  const updated180 = repositories.filter((repo) =>
    isWithinDays(repo.pushed_at ?? repo.updated_at, 180, now),
  ).length;
  const originalsActive180 = originals.filter((repo) =>
    isWithinDays(repo.pushed_at ?? repo.updated_at, 180, now),
  ).length;

  const totalStars = calculateTotalStars(repositories);
  const totalForks = calculateTotalForks(repositories);

  const byStars = [...repositories].sort(
    (a, b) => safeNumber(b.stargazers_count) - safeNumber(a.stargazers_count),
  );
  const byForks = [...repositories].sort(
    (a, b) => safeNumber(b.forks_count) - safeNumber(a.forks_count),
  );
  const byUpdated = [...repositories].sort(
    (a, b) => parseDate(b.pushed_at ?? b.updated_at) - parseDate(a.pushed_at ?? a.updated_at),
  );

  return {
    total: repositories.length,
    originals: originals.length,
    forks,
    archived,
    activeLast30Days: active30,
    activeLast90Days: active90,
    updatedLast180Days: updated180,
    originalActiveRatio: originals.length > 0 ? round(originalsActive180 / originals.length, 3) : 0,
    totalStars,
    totalForks,
    totalOpenIssues: repositories.reduce((sum, repo) => sum + safeNumber(repo.open_issues_count), 0),
    totalSizeKb: repositories.reduce((sum, repo) => sum + safeNumber(repo.size), 0),
    averageStarsPerOriginal: calculateAverageStars(repositories),
    averageForksPerOriginal:
      originals.length > 0
        ? round(originals.reduce((sum, repo) => sum + safeNumber(repo.forks_count), 0) / originals.length, 2)
        : 0,
    mostStarred: byStars.length > 0 ? mapRepository(byStars[0]) : null,
    mostForked: byForks.length > 0 ? mapRepository(byForks[0]) : null,
    recentlyUpdated: byUpdated.length > 0 ? mapRepository(byUpdated[0]) : null,
  };
}

function engagementScore(repo: GithubRepo, now: Date): number {
  const recencyDays = daysSince(repo.pushed_at ?? repo.updated_at, now) ?? 365;
  const recency = recencyDays <= 30 ? 10 : recencyDays <= 90 ? 6 : recencyDays <= 365 ? 2 : 0;
  return (
    safeNumber(repo.stargazers_count) * 4 +
    safeNumber(repo.forks_count) * 3 +
    Math.min(safeNumber(repo.open_issues_count), 20) * 0.5 +
    recency
  );
}

export function getTopRepositories(
  repositories: GithubRepo[],
  limit = 5,
  by: 'stars' | 'engagement' = 'stars',
  now = new Date(),
): RepositoryView[] {
  return [...repositories]
    .sort((a, b) => {
      if (by === 'engagement') return engagementScore(b, now) - engagementScore(a, now);
      return (
        safeNumber(b.stargazers_count) - safeNumber(a.stargazers_count) ||
        safeNumber(b.forks_count) - safeNumber(a.forks_count) ||
        parseDate(b.pushed_at ?? b.updated_at) - parseDate(a.pushed_at ?? a.updated_at)
      );
    })
    .slice(0, limit)
    .map(mapRepository);
}

const EVENT_CATEGORIES: Record<string, { category: string; label: string }> = {
  PushEvent: { category: 'push', label: 'Pushes' },
  PullRequestEvent: { category: 'pull_request', label: 'Pull requests' },
  PullRequestReviewEvent: { category: 'pull_request', label: 'Pull request reviews' },
  PullRequestReviewCommentEvent: { category: 'pull_request', label: 'Pull request reviews' },
  IssuesEvent: { category: 'issue', label: 'Issues' },
  IssueCommentEvent: { category: 'issue', label: 'Issue comments' },
  CreateEvent: { category: 'create', label: 'Branches, tags & repos' },
  DeleteEvent: { category: 'other', label: 'Deletions' },
  WatchEvent: { category: 'watch', label: 'Stars given' },
  ForkEvent: { category: 'fork', label: 'Forks' },
  ReleaseEvent: { category: 'release', label: 'Releases' },
  MemberEvent: { category: 'other', label: 'Collaboration' },
  PublicEvent: { category: 'other', label: 'Repository visibility' },
};

export function getEventCategory(type: string): string {
  return EVENT_CATEGORIES[type]?.category ?? 'other';
}

function truncate(value: string, max = 140): string {
  return value.length > max ? `${value.slice(0, max - 1)}\u2026` : value;
}

export function buildEventDetail(event: GithubEvent): string {
  const payload = event.payload ?? {};
  const ref = payload.ref?.replace('refs/heads/', '').replace('refs/tags/', '') ?? '';

  switch (event.type) {
    case 'PushEvent': {
      const count = payload.distinct_size ?? payload.size ?? payload.commits?.length ?? 0;
      return `${count} commit${count === 1 ? '' : 's'} pushed${ref ? ` to ${ref}` : ''}`;
    }
    case 'PullRequestEvent': {
      const pr = payload.pull_request;
      return truncate(
        `${payload.action ?? 'updated'} pull request${pr?.number ? ` #${pr.number}` : ''}${
          pr?.title ? `: ${pr.title}` : ''
        }`,
      );
    }
    case 'PullRequestReviewEvent':
      return truncate(`Reviewed pull request${payload.pull_request?.title ? `: ${payload.pull_request.title}` : ''}`);
    case 'IssuesEvent':
      return truncate(
        `${payload.action ?? 'updated'} issue${payload.issue?.number ? ` #${payload.issue.number}` : ''}${
          payload.issue?.title ? `: ${payload.issue.title}` : ''
        }`,
      );
    case 'IssueCommentEvent':
      return truncate(`Commented on issue${payload.issue?.title ? `: ${payload.issue.title}` : ''}`);
    case 'CreateEvent':
      return `Created ${payload.ref_type ?? 'resource'}${ref ? ` ${ref}` : ''}`;
    case 'DeleteEvent':
      return `Deleted ${payload.ref_type ?? 'resource'}${ref ? ` ${ref}` : ''}`;
    case 'WatchEvent':
      return 'Starred this repository';
    case 'ForkEvent':
      return `Forked to ${payload.forkee?.full_name ?? 'another repository'}`;
    case 'ReleaseEvent':
      return `Published release${payload.release?.tag_name ? ` ${payload.release.tag_name}` : ''}`;
    case 'MemberEvent':
      return `Updated collaborators${payload.member?.login ? ` (${payload.member.login})` : ''}`;
    default:
      return truncate(event.type);
  }
}

function mapEvent(event: GithubEvent): EventView {
  return {
    id: event.id,
    type: event.type,
    category: getEventCategory(event.type),
    repo: event.repo?.name ?? '',
    repoUrl: event.repo?.name ? `https://github.com/${event.repo.name}` : 'https://github.com',
    detail: buildEventDetail(event),
    createdAt: event.created_at,
  };
}

/** Summarizes the limited public events feed. Never extrapolated into a full contribution calendar. */
export function analyzeActivity(events: GithubEvent[], now = new Date()): ActivityAnalysis {
  const recent = [...events].sort(
    (a, b) => parseDate(b.created_at) - parseDate(a.created_at),
  );

  const activeDays30 = new Set<string>();
  const activeDays90 = new Set<string>();
  const byDayMap = new Map<string, number>();
  const counts = new Map<string, number>();
  let pushes = 0;
  let pullRequests = 0;
  let issues = 0;
  let repositoryCreations = 0;
  let watches = 0;
  let forks = 0;
  let releases = 0;
  let otherEvents = 0;
  let commitsPushedLast30Days = 0;
  let eventsLast7Days = 0;

  for (const event of recent) {
    const timestamp = parseDate(event.created_at);
    if (Number.isNaN(timestamp)) continue;
    const date = new Date(timestamp);
    const key = dateKey(date);
    const category = getEventCategory(event.type);

    counts.set(category, (counts.get(category) ?? 0) + 1);

    if (isWithinDays(event.created_at, ACTIVITY_WINDOW_DAYS, now)) {
      activeDays90.add(key);
    }
    if (isWithinDays(event.created_at, 30, now)) {
      activeDays30.add(key);
      byDayMap.set(key, (byDayMap.get(key) ?? 0) + 1);
      if (event.type === 'PushEvent') {
        commitsPushedLast30Days += safeNumber(
          event.payload?.distinct_size ?? event.payload?.size ?? event.payload?.commits?.length ?? 0,
        );
      }
    }
    if (isWithinDays(event.created_at, 7, now)) {
      eventsLast7Days += 1;
    }

    switch (category) {
      case 'push':
        pushes += 1;
        break;
      case 'pull_request':
        pullRequests += 1;
        break;
      case 'issue':
        issues += 1;
        break;
      case 'create':
        if (event.payload?.ref_type === 'repository') repositoryCreations += 1;
        break;
      case 'watch':
        watches += 1;
        break;
      case 'fork':
        forks += 1;
        break;
      case 'release':
        releases += 1;
        break;
      default:
        otherEvents += 1;
    }
  }

  const byType: EventTypeCount[] = [...counts.entries()]
    .map(([type, count]) => {
      const labelMap: Record<string, string> = {
        push: 'Pushes',
        pull_request: 'Pull requests',
        issue: 'Issues & comments',
        create: 'Repository creation',
        watch: 'Stars given',
        fork: 'Forks',
        release: 'Releases',
        other: 'Other events',
      };
      return { type, label: labelMap[type] ?? type, count };
    })
    .sort((a, b) => b.count - a.count);

  const byDay: Array<{ date: string; count: number }> = [];
  if (recent.length > 0) {
    for (let offset = 29; offset >= 0; offset -= 1) {
      const key = dateKey(new Date(now.getTime() - offset * DAY_MS));
      byDay.push({ date: key, count: byDayMap.get(key) ?? 0 });
    }
  }

  const mostActiveDay =
    [...byDayMap.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;

  return {
    windowDays: ACTIVITY_WINDOW_DAYS,
    totalEvents: recent.length,
    byType,
    pushes,
    pullRequests,
    issues,
    repositoryCreations,
    watches,
    forks,
    releases,
    otherEvents,
    commitsPushedLast30Days,
    activeDaysLast30: activeDays30.size,
    activeDaysLast90: activeDays90.size,
    eventsLast7Days,
    lastEventAt: recent[0]?.created_at ?? null,
    mostActiveDay: mostActiveDay ? { date: mostActiveDay[0], count: mostActiveDay[1] } : null,
    byDay,
    recentEvents: recent.slice(0, 20).map(mapEvent),
    note: EVENT_PAGE_LIMIT_NOTE,
    limitations: [
      EVENT_PAGE_LIMIT_NOTE,
      'Only public events are returned. Private repository activity is not visible.',
      'The feed is a recency window, not a cumulative contribution calendar. Day counts in this view should not be read as total contributions.',
    ],
  };
}

export interface InsightInput {
  profile: GithubUser;
  repositories: GithubRepo[];
  summary: RepositorySummary;
  languages: LanguageAnalysis;
  activity: ActivityAnalysis;
  score: { score: number; components: Array<{ label: string; score: number; max: number }> };
  accountAge: AccountAge;
}

export function generateDeveloperInsights(input: InsightInput): Insight[] {
  const { summary, languages, activity, repositories, accountAge, score, profile } = input;
  const insights: Insight[] = [];

  if (languages.primaryLanguage && languages.totalBytes > 0) {
    const primary = languages.languages[0];
    insights.push({
      key: 'primary-language',
      title: `${languages.primaryLanguage} leads the codebase`,
      description: `${languages.primaryLanguage} accounts for ${primary.percentage.toFixed(
        1,
      )}% of analyzed code bytes and appears in ${primary.repositories} of ${
        languages.repositoriesAnalyzed
      } analyzed repositories.`,
      tone: 'positive',
    });
  } else if (repositories.length > 0) {
    insights.push({
      key: 'primary-language',
      title: 'Language bytes unavailable',
      description:
        'GitHub did not return language byte data for the analyzed repositories, so language shares cannot be calculated.',
      tone: 'caution',
    });
  }

  if (summary.mostStarred) {
    const top = summary.mostStarred;
    if (top.stars > 0) {
      insights.push({
        key: 'top-repository',
        title: `${top.name} is the most-starred repository`,
        description: `${top.fullName} has ${top.stars.toLocaleString('en-US')} stars and ${top.forks.toLocaleString(
          'en-US',
        )} forks${top.language ? `, built primarily with ${top.language}` : ''}.`,
        tone: 'positive',
      });
    } else {
      insights.push({
        key: 'top-repository',
        title: 'No stars yet',
        description:
          'No public repository has stars yet. Stars are a cumulative community signal and take time to accumulate.',
        tone: 'neutral',
      });
    }
  }

  insights.push({
    key: 'portfolio',
    title: 'Repository composition',
    description: `${summary.originals} original repositories and ${summary.forks} forks make up the public portfolio${
      summary.archived > 0 ? `, including ${summary.archived} archived repositories` : ''
    }. ${
      summary.originals > 0
        ? `${summary.activeLast90Days} repositories were pushed to in the last 90 days.`
        : 'There are no original repositories to analyze.'
    }`,
    tone: summary.originals > 0 && summary.activeLast90Days > 0 ? 'positive' : 'neutral',
  });

  if (summary.originals > 0) {
    insights.push({
      key: 'average-stars',
      title: 'Average popularity per original repository',
      description: `Original repositories average ${summary.averageStarsPerOriginal.toFixed(
        1,
      )} stars each (${summary.totalStars.toLocaleString('en-US')} stars in total). Popularity is highly skewed: a few repositories often carry most stars.`,
      tone: summary.averageStarsPerOriginal > 0 ? 'positive' : 'neutral',
    });
  }

  if (languages.diversity.distinctLanguages > 0) {
    insights.push({
      key: 'language-diversity',
      title: `${languages.diversity.level} language diversity`,
      description: `${languages.diversity.distinctLanguages} distinct languages were detected, with a normalized byte-distribution score of ${languages.diversity.normalizedEntropy.toFixed(
        0,
      )}/100. This reflects spread across languages, not expertise level.`,
      tone: languages.diversity.distinctLanguages >= 3 ? 'positive' : 'neutral',
    });
  }

  if (summary.originals > 0) {
    insights.push({
      key: 'maintenance',
      title: 'Maintenance signal',
      description: `${Math.round(summary.originalActiveRatio * 100)}% of original repositories were pushed to within the last 180 days. ${
        summary.archived > 0
          ? `${summary.archived} archived repositories are excluded from active maintenance.`
          : 'No archived repositories were returned.'
      }`,
      tone: summary.originalActiveRatio >= 0.5 ? 'positive' : 'caution',
    });
  }

  if (activity.totalEvents === 0) {
    insights.push({
      key: 'activity',
      title: 'Recent public activity is unavailable',
      description:
        'GitHub returned no public events for this account. This can happen even for active developers because the public events feed is limited. No activity has been inferred or fabricated.',
      tone: 'caution',
    });
  } else {
    insights.push({
      key: 'activity',
      title: `${activity.activeDaysLast30} active days in the last 30 days`,
      description: `The recent public feed contains ${activity.totalEvents} events, including ${activity.pushes} pushes and ${activity.commitsPushedLast30Days} commits pushed in the last 30 days. This is a recent snapshot, not a contribution total.`,
      tone: activity.activeDaysLast30 > 0 ? 'positive' : 'neutral',
    });
  }

  if (accountAge.totalDays > 0) {
    const years = accountAge.totalDays / 365.25;
    const reposPerYear = years > 0 ? summary.originals / years : summary.originals;
    insights.push({
      key: 'account-age',
      title: `Account is ${accountAge.label} old`,
      description: `Created ${new Date(accountAge.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })}. The public portfolio averages ${reposPerYear.toFixed(1)} original repositories per account year.`,
      tone: 'neutral',
    });
  }

  if (score.score > 0 && score.components.length > 0) {
    const strongest = [...score.components].sort((a, b) => b.max - a.max)[0];
    const weakest = [...score.components].sort((a, b) => a.score / a.max - b.score / b.max)[0];
    insights.push({
      key: 'score',
      title: 'Strongest and weakest score signals',
      description: `The largest weighted contributor is ${strongest.label} (${strongest.score.toFixed(
        1,
      )}/${strongest.max}). The lowest relative signal is ${weakest.label} (${weakest.score.toFixed(1)}/${
        weakest.max
      }). These are activity signals, not a measure of developer quality.`,
      tone: 'neutral',
    });
  }

  if (profile.followers > 0) {
    // Followers are shown as context only; they are not part of the score.
    insights.push({
      key: 'followers',
      title: `${profile.followers.toLocaleString('en-US')} followers`,
      description:
        'Follower count is presented as profile context only. It is intentionally excluded from the GitHub Activity Score because it is not a code or activity signal.',
      tone: 'neutral',
    });
  }

  return insights;
}

export interface BuildAnalyticsInput {
  profile: GithubUser;
  repositories: GithubRepo[];
  languageResults: LanguageInput[];
  languageMeta: LanguageMeta;
  events: GithubEvent[];
  repositoriesTruncated?: boolean;
  eventWarning?: string;
  now?: Date;
}

export function buildAnalytics(input: BuildAnalyticsInput): AnalyticsResult {
  const now = input.now ?? new Date();
  const languages = calculateLanguageDistribution(input.languageResults, input.languageMeta);
  const summary = calculateRepositorySummary(input.repositories, now);
  const activity = analyzeActivity(input.events, now);
  const score = calculateActivityScore({
    repositories: input.repositories,
    totalStars: summary.totalStars,
    totalForks: summary.totalForks,
    languageCount: languages.diversity.distinctLanguages,
    languagesPartial: languages.partial,
    activity,
    now,
  });
  const accountAge = calculateAccountAge(input.profile.created_at, now);

  const insights = generateDeveloperInsights({
    profile: input.profile,
    repositories: input.repositories,
    summary,
    languages,
    activity,
    score,
    accountAge,
  });

  const limitations = [
    'Analysis covers up to 300 of the most recently updated public repositories returned by GitHub. Private and older repositories are not included.',
    'Language bytes come from GitHub\u2019s per-repository language detection and can include vendored, generated or documentation files. Forked and archived repositories are excluded from language analysis.',
    EVENT_PAGE_LIMIT_NOTE,
    'Stars and forks are cumulative community signals and are influenced by factors unrelated to code quality.',
    'The GitHub Activity Score is not a measure of coding ability, code quality, seniority or employability.',
    ...(input.repositoriesTruncated
      ? ['The repository list was truncated at 300 entries, so totals may understate very large accounts.']
      : []),
    ...(input.eventWarning ? [input.eventWarning] : []),
    ...languages.warnings,
  ];

  return {
    username: input.profile.login,
    generatedAt: now.toISOString(),
    repositories: summary,
    languages,
    activity,
    score,
    insights,
    topRepositories: getTopRepositories(input.repositories, 5, 'stars', now),
    topByEngagement: getTopRepositories(input.repositories, 5, 'engagement', now),
    limitations: [...new Set(limitations)],
  };
}

export function buildCompareUser(
  profile: GithubUser,
  repositories: GithubRepo[],
  analytics: Pick<AnalyticsResult, 'score' | 'languages' | 'topRepositories' | 'activity'>,
  now = new Date(),
): CompareUser {
  const originals = repositories.filter((repo) => !repo.fork).length;
  return {
    username: profile.login,
    profile: {
      login: profile.login,
      name: profile.name,
      avatarUrl: profile.avatar_url,
      htmlUrl: profile.html_url,
      bio: profile.bio,
      location: profile.location,
      company: profile.company,
      followers: profile.followers,
      following: profile.following,
      publicRepos: profile.public_repos,
      createdAt: profile.created_at,
    },
    accountAge: calculateAccountAge(profile.created_at, now),
    totalStars: calculateTotalStars(repositories),
    totalForks: calculateTotalForks(repositories),
    originalRepositories: originals,
    totalRepositories: repositories.length,
    score: analytics.score,
    languages: analytics.languages.languages,
    topRepositories: analytics.topRepositories,
    activity: {
      eventsLast30Days: analytics.activity.byDay.reduce((sum, day) => sum + day.count, 0),
      activeDaysLast30: analytics.activity.activeDaysLast30,
      totalEvents: analytics.activity.totalEvents,
    },
  };
}
