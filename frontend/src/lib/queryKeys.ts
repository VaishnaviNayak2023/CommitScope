import type { RepositoryFilters } from '@/types/api';

export const queryKeys = {
  auth: ['auth', 'me'] as const,
  dashboard: (username: string) => ['github', 'dashboard', username] as const,
  repositories: (username: string, filters: RepositoryFilters) =>
    ['github', 'repositories', username, filters] as const,
  languages: (username: string) => ['github', 'languages', username] as const,
  activity: (username: string) => ['github', 'activity', username] as const,
  compare: (user1: string, user2: string) => ['github', 'compare', user1, user2] as const,
  organization: (org: string) => ['github', 'organization', org] as const,
  snapshot: (snapshotId: string) => ['snapshot', snapshotId] as const,
  githubOauthStatus: ['github-oauth-status'] as const,
  saved: ['users', 'saved'] as const,
  history: ['users', 'history'] as const,
};
