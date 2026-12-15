import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { analyzeOrganization, analyzeUser, buildDashboardData } from '../services/analysis.service.js';
import { buildCompareUser } from '../services/analytics.service.js';
import { recordSearch } from '../services/user.service.js';
import { logger } from '../utils/logger.js';
import type { CompareUser } from '../types/analytics.js';
import type { RepositoryView } from '../types/analytics.js';
import {
  compareQuerySchema,
  repositoryQuerySchema,
  type RepositoryQuery,
} from '../validators/github.validator.js';

function usernameFrom(req: Request): string {
  return String(req.params.username).toLowerCase();
}

function filterAndSortRepositories(
  repositories: RepositoryView[],
  query: RepositoryQuery,
): { items: RepositoryView[]; total: number; languages: string[] } {
  const languages = [...new Set(repositories.map((repo) => repo.language).filter(Boolean) as string[])].sort(
    (a, b) => a.localeCompare(b),
  );

  let filtered = repositories;

  if (query.type === 'sources') filtered = filtered.filter((repo) => !repo.fork);
  if (query.type === 'forks') filtered = filtered.filter((repo) => repo.fork);
  if (query.archived === 'active') filtered = filtered.filter((repo) => !repo.archived);
  if (query.archived === 'only') filtered = filtered.filter((repo) => repo.archived);
  if (query.language) {
    const language = query.language.toLowerCase();
    filtered = filtered.filter((repo) => repo.language?.toLowerCase() === language);
  }
  if (query.q) {
    const term = query.q.toLowerCase();
    filtered = filtered.filter(
      (repo) =>
        repo.name.toLowerCase().includes(term) ||
        (repo.description ?? '').toLowerCase().includes(term) ||
        repo.topics.some((topic) => topic.toLowerCase().includes(term)),
    );
  }

  const direction = query.order === 'asc' ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => {
    switch (query.sort) {
      case 'name':
        return a.name.localeCompare(b.name) * direction;
      case 'stars':
        return (a.stars - b.stars || a.forks - b.forks) * direction;
      case 'forks':
        return (a.forks - b.forks || a.stars - b.stars) * direction;
      case 'created':
        return (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * direction;
      case 'updated':
      default:
        return (
          (Date.parse(a.pushedAt ?? a.updatedAt) - Date.parse(b.pushedAt ?? b.updatedAt)) * direction
        );
    }
  });

  return { items: sorted, total: sorted.length, languages };
}

export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  const bundle = await analyzeUser(usernameFrom(req));
  sendSuccess(res, {
    profile: bundle.profileView,
    repositories: bundle.analytics.repositories,
    meta: { ...bundle.meta, generatedAt: bundle.analytics.generatedAt },
  });
});

export const getRepositories = asyncHandler(async (req: Request, res: Response) => {
  const query = repositoryQuerySchema.parse(req.query);
  const bundle = await analyzeUser(usernameFrom(req));
  const { items, total, languages } = filterAndSortRepositories(bundle.repositories, query);
  const totalPages = Math.max(1, Math.ceil(total / query.perPage));
  const page = Math.min(query.page, totalPages);
  const start = (page - 1) * query.perPage;

  sendSuccess(
    res,
    {
      repositories: items.slice(start, start + query.perPage),
      filters: { languages },
    },
    200,
    {
      page,
      perPage: query.perPage,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
      fetchedRepositoryCount: bundle.meta.repositoryCount,
      repositoriesTruncated: bundle.meta.repositoriesTruncated,
      sort: query.sort,
      order: query.order,
    },
  );
});

export const getLanguages = asyncHandler(async (req: Request, res: Response) => {
  const bundle = await analyzeUser(usernameFrom(req));
  sendSuccess(res, {
    username: bundle.profileView.login,
    languages: bundle.analytics.languages,
    meta: {
      generatedAt: bundle.analytics.generatedAt,
      repositoryCount: bundle.meta.repositoryCount,
    },
  });
});

export const getActivity = asyncHandler(async (req: Request, res: Response) => {
  const bundle = await analyzeUser(usernameFrom(req));
  sendSuccess(res, {
    username: bundle.profileView.login,
    activity: bundle.analytics.activity,
    meta: {
      generatedAt: bundle.analytics.generatedAt,
      eventWarning: bundle.meta.eventWarning,
    },
  });
});

export const getAnalytics = asyncHandler(async (req: Request, res: Response) => {
  const bundle = await analyzeUser(usernameFrom(req));
  sendSuccess(res, { ...bundle.analytics, meta: bundle.meta });
});

export const getScore = asyncHandler(async (req: Request, res: Response) => {
  const bundle = await analyzeUser(usernameFrom(req));
  sendSuccess(res, {
    username: bundle.profileView.login,
    score: bundle.analytics.score,
    generatedAt: bundle.analytics.generatedAt,
  });
});

export const getDashboard = asyncHandler(async (req: Request, res: Response) => {
  const username = usernameFrom(req);
  const bundle = await analyzeUser(username);

  if (req.userId) {
    try {
      await recordSearch(req.userId, username);
    } catch (error) {
      logger.warn({ err: error }, 'Unable to record search history');
    }
  }

  sendSuccess(res, buildDashboardData(bundle));
});

export const getContributions = asyncHandler(async (req: Request, res: Response) => {
  const bundle = await analyzeUser(usernameFrom(req));
  sendSuccess(res, {
    username: bundle.profileView.login,
    contributions: bundle.contributions,
    generatedAt: bundle.analytics.generatedAt,
  });
});

function orgFrom(req: Request): string {
  return String(req.params.org).toLowerCase();
}

export const getOrganizationDashboard = asyncHandler(async (req: Request, res: Response) => {
  const bundle = await analyzeOrganization(orgFrom(req));
  const dashboard = buildDashboardData(bundle);

  sendSuccess(res, {
    ...dashboard,
    profile: {
      ...dashboard.profile,
      type: bundle.organization.type ?? 'Organization',
    },
    members: bundle.members.map((member) => ({
      login: member.login,
      id: member.id,
      avatarUrl: member.avatar_url,
      htmlUrl: member.html_url,
      type: member.type ?? null,
    })),
    memberCount: bundle.members.length,
    memberWarning: bundle.memberWarning,
  });
});

export const getOrganizationMembers = asyncHandler(async (req: Request, res: Response) => {
  const bundle = await analyzeOrganization(orgFrom(req));
  sendSuccess(res, {
    organization: bundle.profileView.login,
    members: bundle.members.map((member) => ({
      login: member.login,
      id: member.id,
      avatarUrl: member.avatar_url,
      htmlUrl: member.html_url,
      type: member.type ?? null,
    })),
    memberCount: bundle.members.length,
    memberWarning: bundle.memberWarning,
    generatedAt: bundle.analytics.generatedAt,
  });
});

export const compareDevelopers = asyncHandler(async (req: Request, res: Response) => {
  const query = compareQuerySchema.parse(req.query);

  const [bundle1, bundle2] = await Promise.all([
    analyzeUser(query.user1),
    analyzeUser(query.user2),
  ]);

  const user1: CompareUser = buildCompareUser(
    bundle1.profile,
    bundle1.rawRepositories,
    bundle1.analytics,
  );
  const user2: CompareUser = buildCompareUser(
    bundle2.profile,
    bundle2.rawRepositories,
    bundle2.analytics,
  );

  sendSuccess(res, {
    user1,
    user2,
    generatedAt: new Date().toISOString(),
    note: 'Comparison metrics describe public GitHub activity and repository signals. They are not a measure of developer quality, skill or employability. Counts may differ from GitHub profile pages because at most 300 recently updated public repositories and up to 40 language samples are analyzed.',
  });
});
