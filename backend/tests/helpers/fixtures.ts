import type { GithubEvent, GithubRepo, GithubUser } from '../../src/types/github.js';

export const DAY_MS = 86_400_000;

export function daysAgo(days: number): string {
  return new Date(Date.now() - days * DAY_MS).toISOString();
}

export function makeUser(overrides: Partial<GithubUser> = {}): GithubUser {
  return {
    login: 'octocat',
    id: 1,
    avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4',
    html_url: 'https://github.com/octocat',
    name: 'The Octocat',
    company: 'GitHub',
    blog: 'https://github.blog',
    location: 'San Francisco',
    email: null,
    bio: 'A friendly cat.',
    twitter_username: 'octocat',
    public_repos: 8,
    public_gists: 2,
    followers: 1200,
    following: 9,
    created_at: '2011-01-25T18:44:36Z',
    updated_at: daysAgo(1),
    ...overrides,
  };
}

let nextRepoId = 1000;

export function makeRepo(overrides: Partial<GithubRepo> = {}): GithubRepo {
  const id = overrides.id ?? nextRepoId++;
  return {
    id,
    name: `repo-${id}`,
    full_name: `octocat/repo-${id}`,
    owner: {
      login: 'octocat',
      avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4',
      html_url: 'https://github.com/octocat',
    },
    html_url: `https://github.com/octocat/repo-${id}`,
    description: 'A test repository',
    fork: false,
    created_at: daysAgo(500),
    updated_at: daysAgo(10),
    pushed_at: daysAgo(10),
    homepage: null,
    size: 1024,
    stargazers_count: 10,
    watchers_count: 10,
    language: 'TypeScript',
    forks_count: 2,
    open_issues_count: 1,
    archived: false,
    topics: ['testing'],
    default_branch: 'main',
    license: { key: 'mit', name: 'MIT License', spdx_id: 'MIT' },
    ...overrides,
  };
}

export function makeEvent(overrides: Partial<GithubEvent> & { type?: string } = {}): GithubEvent {
  return {
    id: String(Math.random()).slice(2),
    type: 'PushEvent',
    actor: {
      id: 1,
      login: 'octocat',
      avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4',
      url: 'https://api.github.com/users/octocat',
    },
    repo: { id: 1, name: 'octocat/repo-1', url: 'https://api.github.com/repos/octocat/repo-1' },
    payload: { ref: 'refs/heads/main', size: 2, distinct_size: 2 },
    public: true,
    created_at: daysAgo(1),
    ...overrides,
  };
}
