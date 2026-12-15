import axios, { type AxiosInstance } from 'axios';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import type { GraphqlContributions } from '../types/github.js';

export const CONTRIBUTIONS_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    contributionsCollection {
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoriesWithContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays
          firstDay
          lastDay
        }
      }
    }
    repositoriesContributedTo(first: 20, includeUserRepositories: false) {
      nodes {
        nameWithOwner
      }
    }
  }
}`;

interface GraphqlCalendarWeek {
  contributionDays?: unknown;
  firstDay?: unknown;
  lastDay?: unknown;
}

interface GraphqlPayload {
  data?: {
    user?: {
      login?: unknown;
      contributionsCollection?: {
        totalCommitContributions?: unknown;
        totalIssueContributions?: unknown;
        totalPullRequestContributions?: unknown;
        totalPullRequestReviewContributions?: unknown;
        totalRepositoriesWithContributions?: unknown;
        contributionCalendar?: {
          totalContributions?: unknown;
          weeks?: GraphqlCalendarWeek[];
        };
      } | null;
      repositoriesContributedTo?: {
        nodes?: Array<{ nameWithOwner?: unknown }>;
      } | null;
    } | null;
  };
  errors?: Array<{ message?: unknown }>;
}

const LIMITATIONS = [
  'GraphQL contributionsCollection covers roughly the last year of activity visible to the configured token; it is not a lifetime history and excludes private activity the token cannot see.',
  'Calendar active days are summed from the weekly contributionDays values returned by GitHub.',
];

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function unavailableContributions(username: string, reason: string): GraphqlContributions {
  return {
    username,
    available: false,
    reason,
    period: 'last-year',
    totalCommitContributions: null,
    totalIssueContributions: null,
    totalPullRequestContributions: null,
    totalPullRequestReviewContributions: null,
    totalRepositoriesWithContributions: null,
    calendarTotalContributions: null,
    calendarActiveDays: null,
    repositoriesContributedTo: [],
    limitations: LIMITATIONS,
  };
}

/** Pure mapper from a raw GraphQL payload to the contributions contract. */
export function mapGraphqlContributions(username: string, payload: GraphqlPayload): GraphqlContributions {
  const user = payload.data?.user;
  const collection = user?.contributionsCollection;
  if (!user || !collection) {
    return unavailableContributions(username, 'GitHub GraphQL did not return contribution data for this user.');
  }

  const weeks = collection.contributionCalendar?.weeks ?? [];
  const activeDays = weeks.reduce((sum, week) => {
    const days = finiteNumber(week.contributionDays);
    return sum + (days ?? 0);
  }, 0);
  const hasCalendar = Boolean(collection.contributionCalendar);

  const repositories = (user.repositoriesContributedTo?.nodes ?? [])
    .map((node) => node.nameWithOwner)
    .filter((name): name is string => typeof name === 'string' && name.length > 0);

  return {
    username,
    available: true,
    reason: null,
    period: 'last-year',
    totalCommitContributions: finiteNumber(collection.totalCommitContributions),
    totalIssueContributions: finiteNumber(collection.totalIssueContributions),
    totalPullRequestContributions: finiteNumber(collection.totalPullRequestContributions),
    totalPullRequestReviewContributions: finiteNumber(collection.totalPullRequestReviewContributions),
    totalRepositoriesWithContributions: finiteNumber(collection.totalRepositoriesWithContributions),
    calendarTotalContributions: finiteNumber(collection.contributionCalendar?.totalContributions),
    calendarActiveDays: hasCalendar ? activeDays : null,
    repositoriesContributedTo: repositories,
    limitations: LIMITATIONS,
  };
}

export class GithubGraphqlService {
  private readonly client: AxiosInstance;
  private readonly token?: string;

  constructor(client?: AxiosInstance, token?: string) {
    this.client =
      client ??
      axios.create({
        baseURL: env.GITHUB_API_BASE_URL,
        timeout: 12_000,
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'github-profile-analyzer/1.0',
        },
      });
    this.token = token;
  }

  /**
   * Fetches last-year contribution analysis via GraphQL when authorized.
   * Never throws: every failure degrades to an `available: false` result so
   * the REST-based dashboard keeps working without a token.
   */
  async fetchContributions(username: string, accessToken?: string): Promise<GraphqlContributions> {
    if (env.GITHUB_GRAPHQL_ENABLED === 'false') {
      return unavailableContributions(username, 'GitHub GraphQL analysis is disabled by server configuration.');
    }

    const token = accessToken ?? this.token ?? env.GITHUB_TOKEN;
    if (!token) {
      return unavailableContributions(
        username,
        'GitHub GraphQL contribution analysis requires authorization. Configure GITHUB_TOKEN on the server (or sign in with GitHub) to enable it.',
      );
    }

    try {
      const response = await this.client.post<GraphqlPayload>('/graphql', {
        query: CONTRIBUTIONS_QUERY,
        variables: { login: username },
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return mapGraphqlContributions(username, response.data ?? {});
    } catch (error) {
      logger.warn(
        { username, message: error instanceof Error ? error.message : 'unknown error' },
        'GitHub GraphQL contribution request failed',
      );
      return unavailableContributions(
        username,
        'GitHub GraphQL contribution analysis could not be completed. The REST-based analysis is unaffected.',
      );
    }
  }
}

export const githubGraphqlService = new GithubGraphqlService();
