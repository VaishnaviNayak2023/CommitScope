import type { GithubRepo } from '../types/github.js';
import type { RepositoryView } from '../types/analytics.js';

export function mapRepository(repo: GithubRepo): RepositoryView {
  return {
    id: repo.id,
    name: repo.name,
    fullName: repo.full_name,
    description: repo.description ?? null,
    htmlUrl: repo.html_url,
    homepage: repo.homepage || null,
    language: repo.language ?? null,
    stars: safeNumber(repo.stargazers_count),
    forks: safeNumber(repo.forks_count),
    openIssues: safeNumber(repo.open_issues_count),
    watchers: safeNumber(repo.watchers_count),
    sizeKb: safeNumber(repo.size),
    createdAt: repo.created_at,
    updatedAt: repo.updated_at,
    pushedAt: repo.pushed_at ?? null,
    defaultBranch: repo.default_branch || 'main',
    archived: Boolean(repo.archived),
    fork: Boolean(repo.fork),
    topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 8) : [],
    license: repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : null,
    owner: {
      login: repo.owner?.login ?? '',
      avatarUrl: repo.owner?.avatar_url ?? '',
      htmlUrl: repo.owner?.html_url ?? '',
    },
  };
}

export function safeNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** GitHub usernames: 1-39 chars, alphanumeric or single hyphens, no leading/trailing hyphen. */
export const GITHUB_USERNAME_REGEX = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}
