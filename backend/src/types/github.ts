export interface GithubUser {
  login: string;
  id: number;
  node_id?: string;
  avatar_url: string;
  html_url: string;
  name: string | null;
  company: string | null;
  blog: string | null;
  location: string | null;
  email: string | null;
  bio: string | null;
  twitter_username?: string | null;
  public_repos: number;
  public_gists: number;
  followers: number;
  following: number;
  created_at: string;
  updated_at: string;
  type?: string;
}

export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string; avatar_url: string; html_url: string };
  html_url: string;
  description: string | null;
  fork: boolean;
  created_at: string;
  updated_at: string;
  pushed_at: string | null;
  homepage: string | null;
  size: number;
  stargazers_count: number;
  watchers_count: number;
  language: string | null;
  forks_count: number;
  open_issues_count: number;
  archived: boolean;
  disabled?: boolean;
  topics?: string[];
  default_branch: string;
  license: { key: string; name: string; spdx_id: string | null } | null;
  visibility?: string;
}

export interface GithubEventActor {
  id: number;
  login: string;
  display_login?: string;
  avatar_url: string;
  url: string;
}

export interface GithubEvent {
  id: string;
  type: string;
  actor: GithubEventActor;
  repo: { id: number; name: string; url: string };
  payload: {
    action?: string;
    ref?: string;
    ref_type?: string;
    size?: number;
    distinct_size?: number;
    head?: string;
    before?: string;
    commits?: Array<{ sha: string; message: string }>;
    pull_request?: {
      number?: number;
      title?: string;
      html_url?: string;
      merged?: boolean;
      state?: string;
    };
    issue?: { number?: number; title?: string; html_url?: string; state?: string };
    release?: { tag_name?: string; name?: string; html_url?: string };
    member?: { login?: string };
    forkee?: { full_name?: string; html_url?: string };
    pages?: Array<{ page_name?: string; title?: string; action?: string }>;
  };
  public: boolean;
  created_at: string;
}

export type LanguageBytes = Record<string, number>;

export interface GithubRateLimit {
  limit: number;
  remaining: number;
  reset: number;
  used: number;
}

export interface GithubOrgMember {
  login: string;
  id: number;
  avatar_url: string;
  html_url: string;
  type?: string;
}

/**
 * Contribution totals from the GitHub GraphQL API (contributionsCollection).
 * Only available when a token is configured on the server; otherwise
 * `available` is false and the numeric fields are null (never fabricated).
 */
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
