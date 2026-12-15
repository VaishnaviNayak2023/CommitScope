export interface ApiEnvelope<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  githubLogin?: string | null;
  createdAt: string;
}

export interface AccountAge {
  createdAt: string;
  totalDays: number;
  years: number;
  months: number;
  days: number;
  label: string;
}

export interface ProfileCompleteness {
  percentage: number;
  filled: number;
  total: number;
  missing: string[];
}

export interface ProfileView {
  login: string;
  id: number;
  name: string | null;
  avatarUrl: string;
  bio: string | null;
  location: string | null;
  company: string | null;
  blog: string | null;
  twitterUsername: string | null;
  htmlUrl: string;
  publicRepos: number;
  publicGists: number;
  followers: number;
  following: number;
  createdAt: string;
  updatedAt: string;
  type?: string | null;
  accountAge: AccountAge;
  completeness: ProfileCompleteness;
}

export interface RepositoryView {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string;
  homepage: string | null;
  language: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  watchers: number;
  sizeKb: number;
  createdAt: string;
  updatedAt: string;
  pushedAt: string | null;
  defaultBranch: string;
  archived: boolean;
  fork: boolean;
  topics: string[];
  license: string | null;
  owner: { login: string; avatarUrl: string; htmlUrl: string };
}

export interface EventView {
  id: string;
  type: string;
  category: string;
  repo: string;
  repoUrl: string;
  detail: string;
  createdAt: string;
}

export interface EventTypeCount {
  type: string;
  label: string;
  count: number;
}

export interface ActivityAnalysis {
  windowDays: number;
  totalEvents: number;
  byType: EventTypeCount[];
  pushes: number;
  pullRequests: number;
  issues: number;
  repositoryCreations: number;
  watches: number;
  forks: number;
  releases: number;
  otherEvents: number;
  commitsPushedLast30Days: number;
  activeDaysLast30: number;
  activeDaysLast90: number;
  eventsLast7Days: number;
  lastEventAt: string | null;
  mostActiveDay: { date: string; count: number } | null;
  byDay: Array<{ date: string; count: number }>;
  recentEvents: EventView[];
  note: string;
  limitations: string[];
}

export interface LanguageStat {
  language: string;
  bytes: number;
  percentage: number;
  repositories: number;
  repositoryPercentage: number;
}

export interface LanguageAnalysis {
  totalBytes: number;
  languages: LanguageStat[];
  byBytes: LanguageStat[];
  byRepositoryCount: LanguageStat[];
  primaryLanguage: string | null;
  repositoriesAnalyzed: number;
  repositoriesSkipped: number;
  partial: boolean;
  warnings: string[];
  diversity: {
    distinctLanguages: number;
    normalizedEntropy: number;
    level: 'Low' | 'Moderate' | 'High' | 'Very high';
  };
  methodologyNote: string;
}

export interface RepositorySummary {
  total: number;
  originals: number;
  forks: number;
  archived: number;
  activeLast30Days: number;
  activeLast90Days: number;
  updatedLast180Days: number;
  originalActiveRatio: number;
  totalStars: number;
  totalForks: number;
  totalOpenIssues: number;
  totalSizeKb: number;
  averageStarsPerOriginal: number;
  averageForksPerOriginal: number;
  mostStarred: RepositoryView | null;
  mostForked: RepositoryView | null;
  recentlyUpdated: RepositoryView | null;
}

export interface ScoreComponent {
  key: string;
  label: string;
  score: number;
  max: number;
  description: string;
  evidence: string;
}

export type ScoreConfidence = 'high' | 'medium' | 'insufficient';

export interface ActivityScore {
  score: number;
  grade: 'Excellent' | 'Strong' | 'Moderate' | 'Developing' | 'Early';
  band: string;
  confidence: ScoreConfidence;
  confidenceLabel: string;
  components: ScoreComponent[];
  notes: string[];
  methodology: {
    version: string;
    summary: string;
    weights: Array<{ key: string; label: string; max: number }>;
  };
}

export interface Insight {
  key: string;
  title: string;
  description: string;
  tone: 'positive' | 'neutral' | 'caution';
}

export interface AnalyticsResult {
  username: string;
  generatedAt: string;
  repositories: RepositorySummary;
  languages: LanguageAnalysis;
  activity: ActivityAnalysis;
  score: ActivityScore;
  insights: Insight[];
  topRepositories: RepositoryView[];
  topByEngagement: RepositoryView[];
  limitations: string[];
}

export interface DashboardMeta {
  repositoriesTruncated: boolean;
  languagesPartial: boolean;
  languageWarnings: string[];
  eventWarning: string | null;
  githubTokenConfigured: boolean;
  repositoryCount: number;
}

export interface DashboardData {
  profile: ProfileView;
  statistics: RepositorySummary & {
    followers: number;
    following: number;
    publicRepos: number;
  };
  score: ActivityScore;
  insights: Insight[];
  languages: LanguageAnalysis;
  activity: ActivityAnalysis;
  contributions?: GraphqlContributions;
  topRepositories: RepositoryView[];
  recentRepositories: RepositoryView[];
  limitations: string[];
  generatedAt: string;
  meta: DashboardMeta;
}

export interface GraphqlContributions {
  username: string;
  available: boolean;
  reason: string | null;
  period: string;
  totalCommitContributions: number | null;
  totalIssueContributions: number | null;
  totalPullRequestContributions: number | null;
  totalPullRequestReviewContributions: number | null;
  totalRepositoriesWithContributions: number | null;
  calendarTotalContributions: number | null;
  calendarActiveDays: number | null;
  repositoriesContributedTo: string[];
  limitations: string[];
}

export interface OrgMember {
  login: string;
  id: number;
  avatarUrl: string;
  htmlUrl: string;
  type: string | null;
}

export interface OrganizationDashboardData extends DashboardData {
  members: OrgMember[];
  memberCount: number;
  memberWarning: string | null;
}

export interface SnapshotCreated {
  snapshotId: string;
  username: string;
  generatedAt: string;
  createdAt: string;
  persistent: boolean;
  url: string;
}

export interface SnapshotData {
  snapshotId: string;
  username: string;
  generatedAt: string;
  createdAt: string;
  persistent: boolean;
  data: DashboardData;
}

export interface RepositoryMeta {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  fetchedRepositoryCount: number;
  repositoriesTruncated: boolean;
  sort: string;
  order: string;
}

export interface RepositoryPageData {
  repositories: RepositoryView[];
  filters: { languages: string[] };
  meta: RepositoryMeta;
}

export interface CompareUser {
  username: string;
  profile: {
    login: string;
    name: string | null;
    avatarUrl: string;
    htmlUrl: string;
    bio: string | null;
    location: string | null;
    company: string | null;
    followers: number;
    following: number;
    publicRepos: number;
    createdAt: string;
  };
  accountAge: AccountAge;
  totalStars: number;
  totalForks: number;
  originalRepositories: number;
  totalRepositories: number;
  score: ActivityScore;
  languages: LanguageStat[];
  topRepositories: RepositoryView[];
  activity: { eventsLast30Days: number; activeDaysLast30: number; totalEvents: number };
}

export interface CompareResult {
  user1: CompareUser;
  user2: CompareUser;
  generatedAt: string;
  note: string;
}

export interface SavedProfileEntry {
  id: string;
  githubUsername: string;
  savedAt: string;
}

export interface HistoryEntry {
  id: string;
  githubUsername: string;
  searchedAt: string;
}

export type RepositorySort = 'stars' | 'forks' | 'updated' | 'created' | 'name';
export type RepositoryType = 'all' | 'sources' | 'forks';
export type ArchivedFilter = 'all' | 'active' | 'only';

export interface RepositoryFilters {
  page: number;
  perPage: number;
  sort: RepositorySort;
  order: 'asc' | 'desc';
  language: string;
  type: RepositoryType;
  archived: ArchivedFilter;
  q: string;
}
