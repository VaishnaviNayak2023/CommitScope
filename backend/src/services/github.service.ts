import axios, { AxiosError, type AxiosInstance } from 'axios';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { createCacheStore, type CacheStore } from '../utils/cache.js';
import { logger } from '../utils/logger.js';
import type { GithubEvent, GithubOrgMember, GithubRateLimit, GithubRepo, GithubUser, LanguageBytes } from '../types/github.js';

interface CacheRecord {
  data: unknown;
  etag?: string;
}

interface RequestOptions {
  ttlMs: number;
  label: string;
  notFoundMessage?: string;
  conditional?: boolean;
}

export interface RepoFetchResult {
  repositories: GithubRepo[];
  pagesFetched: number;
  truncated: boolean;
}

export interface RepoLanguagesResult {
  repo: string;
  fullName: string;
  languages: LanguageBytes;
}

export interface LanguageFetchResult {
  results: RepoLanguagesResult[];
  reposConsidered: number;
  reposAnalyzed: number;
  reposSkipped: number;
  partial: boolean;
  warnings: string[];
}

const CACHE_TTL = {
  profile: 5 * 60_000,
  repositories: 5 * 60_000,
  languages: 60 * 60_000,
  events: 2 * 60_000,
};

export const LANGUAGE_SAMPLE_LIMIT = 40;
export const LANGUAGE_SAMPLE_LIMIT_ANONYMOUS = 12;

type GithubErrorPayload = { message?: string };

function rateLimitFromHeaders(headers: Record<string, unknown>): GithubRateLimit | null {
  const limit = Number(headers['x-ratelimit-limit']);
  const remaining = Number(headers['x-ratelimit-remaining']);
  const reset = Number(headers['x-ratelimit-reset']);
  const used = Number(headers['x-ratelimit-used']);
  if ([limit, remaining, reset, used].some((value) => Number.isNaN(value))) return null;
  return { limit, remaining, reset, used };
}

function mapGithubError(error: unknown, label: string, notFoundMessage: string): ApiError {
  if (error instanceof ApiError) return error;

  const axiosError = error as AxiosError<GithubErrorPayload>;
  const status = axiosError.response?.status;
  const headers = (axiosError.response?.headers ?? {}) as Record<string, unknown>;
  const rate = rateLimitFromHeaders(headers);

  if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') {
    return new ApiError(504, 'GitHub took too long to respond. Please try again.', 'GITHUB_TIMEOUT');
  }

  if (!axiosError.response) {
    return new ApiError(
      502,
      'Could not reach the GitHub API. Check the server connection and try again.',
      'GITHUB_UNREACHABLE',
    );
  }

  if (status === 404) {
    return new ApiError(404, notFoundMessage, 'GITHUB_NOT_FOUND');
  }

  if (status === 401) {
    return new ApiError(
      502,
      'The configured GitHub token was rejected by GitHub. Verify GITHUB_TOKEN on the server.',
      'GITHUB_AUTH_FAILED',
    );
  }

  if (status === 403 || status === 429) {
    const exhausted = rate ? rate.remaining === 0 : false;
    const resetAt = rate ? new Date(rate.reset * 1000).toISOString() : undefined;
    if (exhausted || status === 429) {
      const retryAfter = headers['retry-after'] ? Number(headers['retry-after']) : undefined;
      return new ApiError(
        429,
        resetAt
          ? `GitHub API rate limit exceeded. The limit resets at ${resetAt}.${
              env.githubConfigured ? '' : ' Configure GITHUB_TOKEN on the server for a higher limit.'
            }`
          : 'GitHub API rate limit exceeded. Please try again later.',
        'GITHUB_RATE_LIMITED',
        { resetAt, retryAfterSeconds: retryAfter },
      );
    }
    return new ApiError(502, `GitHub rejected the request for ${label}.`, 'GITHUB_FORBIDDEN');
  }

  if (status === 422) {
    return new ApiError(400, 'GitHub rejected the request as invalid.', 'GITHUB_INVALID_REQUEST');
  }

  if (typeof status === 'number' && status >= 500) {
    return new ApiError(502, 'GitHub is temporarily unavailable. Please try again.', 'GITHUB_UPSTREAM_ERROR');
  }

  return new ApiError(
    502,
    axiosError.response?.data?.message || `Unexpected GitHub API error for ${label}.`,
    'GITHUB_ERROR',
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class GithubService {
  private readonly cache: CacheStore<CacheRecord>;
  private readonly inflight = new Map<string, Promise<unknown>>();
  private readonly client: AxiosInstance;

  constructor(client?: AxiosInstance, cache?: CacheStore<CacheRecord>) {
    this.cache = cache ?? createCacheStore<CacheRecord>(CACHE_TTL.profile, 800);
    this.client =
      client ??
      axios.create({
        baseURL: env.GITHUB_API_BASE_URL,
        timeout: 12_000,
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'github-profile-analyzer/1.0',
          ...(env.GITHUB_TOKEN ? { Authorization: `Bearer ${env.GITHUB_TOKEN}` } : {}),
        },
      });
  }

  private cacheKey(path: string, params?: Record<string, string | number>): string {
    if (!params || Object.keys(params).length === 0) return path;
    const sorted = Object.keys(params)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join('&');
    return `${path}?${sorted}`;
  }

  private async request<T>(
    path: string,
    params: Record<string, string | number> | undefined,
    options: RequestOptions,
  ): Promise<T> {
    const key = this.cacheKey(path, params);
    const cached = await this.cache.get(key);
    if (cached) return cached.data as T;

    const existing = this.inflight.get(key);
    if (existing) return existing as Promise<T>;

    const promise = this.executeRequest<T>(path, params, key, options).finally(() => {
      this.inflight.delete(key);
    });

    this.inflight.set(key, promise);
    return promise;
  }

  private async executeRequest<T>(
    path: string,
    params: Record<string, string | number> | undefined,
    key: string,
    options: RequestOptions,
  ): Promise<T> {
    const stale = options.conditional ? await this.cache.peek(key) : undefined;
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await this.client.get<T>(path, {
          params,
          headers: stale?.etag ? { 'If-None-Match': stale.etag } : undefined,
          validateStatus: (status) => (status >= 200 && status < 300) || status === 304,
        });

        if (response.status === 304 && stale) {
          await this.cache.set(key, stale, options.ttlMs);
          return stale.data as T;
        }

        const etag = typeof response.headers.etag === 'string' ? response.headers.etag : undefined;
        await this.cache.set(key, { data: response.data, etag }, options.ttlMs);
        return response.data;
      } catch (error) {
        const axiosError = error as AxiosError;
        const status = axiosError.response?.status;
        const transient = !axiosError.response || (typeof status === 'number' && status >= 500);

        if (transient && attempt < maxAttempts) {
          logger.warn({ label: options.label, attempt }, 'Transient GitHub API failure, retrying');
          await sleep(250 * attempt);
          continue;
        }

        logger.warn(
          { label: options.label, status, message: axiosError.message },
          'GitHub API request failed',
        );
        throw mapGithubError(
          error,
          options.label,
          options.notFoundMessage ?? `${options.label} was not found.`,
        );
      }
    }

    throw new ApiError(502, 'GitHub request failed after retries.', 'GITHUB_UPSTREAM_ERROR');
  }

  async getProfile(username: string): Promise<GithubUser> {
    try {
      return await this.request<GithubUser>(
        `/users/${encodeURIComponent(username)}`,
        undefined,
        {
          ttlMs: CACHE_TTL.profile,
          label: `profile for "${username}"`,
          notFoundMessage: `GitHub user "${username}" was not found.`,
          conditional: true,
        },
      );
    } catch (error) {
      throw this.withUserContext(error, username);
    }
  }

  private withUserContext(error: unknown, username: string): ApiError {
    if (error instanceof ApiError && error.code === 'GITHUB_NOT_FOUND') {
      return new ApiError(404, `GitHub user "${username}" was not found.`, 'GITHUB_USER_NOT_FOUND');
    }
    return error instanceof ApiError ? error : ApiError.serviceUnavailable();
  }

  async getRepositories(username: string, maxPages = 3): Promise<RepoFetchResult> {
    const repositories: GithubRepo[] = [];
    let pagesFetched = 0;
    let truncated = false;

    for (let page = 1; page <= maxPages; page += 1) {
      try {
        const batch = await this.request<GithubRepo[]>(
          `/users/${encodeURIComponent(username)}/repos`,
          { per_page: 100, page, sort: 'updated', direction: 'desc' },
          {
            ttlMs: CACHE_TTL.repositories,
            label: `repositories for "${username}"`,
            notFoundMessage: `GitHub user "${username}" was not found.`,
            conditional: true,
          },
        );

        pagesFetched += 1;
        const pageRepos = Array.isArray(batch) ? batch : [];
        repositories.push(...pageRepos);

        if (pageRepos.length < 100) break;
        if (page === maxPages) truncated = true;
      } catch (error) {
        if (page === 1) {
          throw this.withUserContext(error, username);
        }
        logger.warn({ username, page }, 'Stopping repository pagination after error');
        truncated = true;
        break;
      }
    }

    const unique = new Map<number, GithubRepo>();
    for (const repo of repositories) unique.set(repo.id, repo);

    return {
      repositories: [...unique.values()],
      pagesFetched,
      truncated,
    };
  }

  async getRepositoryLanguages(owner: string, repo: string): Promise<LanguageBytes> {
    return this.request<LanguageBytes>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`,
      undefined,
      {
        ttlMs: CACHE_TTL.languages,
        label: `languages for ${owner}/${repo}`,
        conditional: true,
      },
    );
  }

  /**
   * Fetches language bytes for the most relevant original repositories.
   * Forked and archived repositories are excluded because they do not
   * represent work authored in the profile. Calls are capped to protect the
   * upstream rate limit, and partial failures degrade gracefully.
   */
  async getLanguagesForRepositories(
    username: string,
    repositories: GithubRepo[],
    maxRepos?: number,
  ): Promise<LanguageFetchResult> {
    // Without a token, GitHub allows ~60 requests/hour per IP (shared egress
    // IPs on free hosting are exhausted by other tenants), so conserve quota
    // by sampling fewer repositories unless the caller overrides the cap.
    const effectiveLimit =
      maxRepos ?? (env.githubConfigured ? LANGUAGE_SAMPLE_LIMIT : LANGUAGE_SAMPLE_LIMIT_ANONYMOUS);
    const eligible = repositories.filter((repo) => !repo.fork && !repo.archived);
    const candidates = [...eligible]
      .sort((a, b) => {
        const aScore = a.stargazers_count * 3 + a.forks_count * 2 + Date.parse(a.pushed_at ?? a.updated_at);
        const bScore = b.stargazers_count * 3 + b.forks_count * 2 + Date.parse(b.pushed_at ?? b.updated_at);
        return bScore - aScore;
      })
      .slice(0, effectiveLimit);

    const results: RepoLanguagesResult[] = [];
    const warnings: string[] = [];
    if (!env.githubConfigured && eligible.length > effectiveLimit) {
      warnings.push(
        `Without a GitHub token, language sampling is capped at ${effectiveLimit} repositories to conserve the shared API quota.`,
      );
    }
    let skipped = 0;
    let rateLimitError: ApiError | null = null;
    const concurrency = 6;

    for (let i = 0; i < candidates.length; i += concurrency) {
      const batch = candidates.slice(i, i + concurrency);
      const settled = await Promise.allSettled(
        batch.map(async (repo) => {
          const languages = await this.getRepositoryLanguages(username, repo.name);
          return { repo: repo.name, fullName: repo.full_name, languages } satisfies RepoLanguagesResult;
        }),
      );

      for (const outcome of settled) {
        if (outcome.status === 'fulfilled') {
          results.push(outcome.value);
        } else {
          skipped += 1;
          const reason = outcome.reason;
          if (reason instanceof ApiError) {
            if (reason.code === 'GITHUB_RATE_LIMITED') rateLimitError = reason;
            warnings.push(reason.message);
          } else {
            warnings.push('A repository language request failed.');
          }
        }
      }

      if (rateLimitError) break;
    }

    if (rateLimitError && results.length === 0) throw rateLimitError;

    return {
      results,
      reposConsidered: candidates.length,
      reposAnalyzed: results.length,
      reposSkipped: skipped,
      partial: skipped > 0,
      warnings: [...new Set(warnings)].slice(0, 3),
    };
  }

  async getPublicEvents(username: string): Promise<GithubEvent[]> {
    try {
      const events = await this.request<GithubEvent[]>(
        `/users/${encodeURIComponent(username)}/events/public`,
        { per_page: 100 },
        {
          ttlMs: CACHE_TTL.events,
          label: `public events for "${username}"`,
          conditional: true,
        },
      );
      return Array.isArray(events) ? events : [];
    } catch (error) {
      throw this.withUserContext(error, username);
    }
  }

  async getOrganization(org: string): Promise<GithubUser> {
    try {
      return await this.request<GithubUser>(
        `/orgs/${encodeURIComponent(org)}`,
        undefined,
        {
          ttlMs: CACHE_TTL.profile,
          label: `organization "${org}"`,
          notFoundMessage: `GitHub organization "${org}" was not found.`,
          conditional: true,
        },
      );
    } catch (error) {
      throw this.withOrgContext(error, org);
    }
  }

  private withOrgContext(error: unknown, org: string): ApiError {
    if (error instanceof ApiError && error.code === 'GITHUB_NOT_FOUND') {
      return new ApiError(404, `GitHub organization "${org}" was not found.`, 'GITHUB_ORG_NOT_FOUND');
    }
    return error instanceof ApiError ? error : ApiError.serviceUnavailable();
  }

  async getOrganizationMembers(org: string): Promise<GithubOrgMember[]> {
    try {
      const collected: GithubOrgMember[] = [];
      const seen = new Set<number>();
      // Public members are paginated at 100/page; cap at 3 pages (300) to
      // protect the upstream rate limit, mirroring repository analysis.
      for (let page = 1; page <= 3; page += 1) {
        const members = await this.request<GithubOrgMember[]>(
          `/orgs/${encodeURIComponent(org)}/public_members`,
          { per_page: 100, page },
          {
            ttlMs: CACHE_TTL.profile,
            label: `public members for organization "${org}"`,
            notFoundMessage: `GitHub organization "${org}" was not found.`,
            conditional: true,
          },
        );
        const list = Array.isArray(members) ? members : [];
        for (const member of list) {
          if (member && typeof member.id === 'number' && !seen.has(member.id)) {
            seen.add(member.id);
            collected.push(member);
          }
        }
        if (list.length < 100) break;
      }
      return collected;
    } catch (error) {
      throw this.withOrgContext(error, org);
    }
  }

  getCacheStatus(): { backend: 'redis' | 'memory'; redisConnected: boolean } {
    return { backend: this.cache.backend, redisConnected: this.cache.redisConnected };
  }

  stop(): void {
    this.cache.stop();
  }

  async checkRateLimit(): Promise<GithubRateLimit | null> {
    try {
      const response = await this.client.get<{ resources: { core: GithubRateLimit } }>('/rate_limit', {
        timeout: 5_000,
      });
      return response.data.resources.core ?? null;
    } catch {
      return null;
    }
  }
}

export const githubService = new GithubService();
