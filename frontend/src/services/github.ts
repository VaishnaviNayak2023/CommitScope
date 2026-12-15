import type { AxiosResponse } from 'axios';
import { api, apiUrl } from './api';
import type {
  ActivityAnalysis,
  ActivityScore,
  AnalyticsResult,
  ApiEnvelope,
  CompareResult,
  DashboardData,
  GraphqlContributions,
  LanguageAnalysis,
  OrgMember,
  OrganizationDashboardData,
  ProfileView,
  RepositoryFilters,
  RepositoryMeta,
  RepositoryPageData,
  RepositoryView,
  RepositorySummary,
} from '@/types/api';

async function unwrap<T>(request: Promise<AxiosResponse<ApiEnvelope<T>>>): Promise<T> {
  const response = await request;
  return response.data.data;
}

export async function fetchDashboard(username: string): Promise<DashboardData> {
  return unwrap<DashboardData>(api.get(`/github/${encodeURIComponent(username)}/dashboard`));
}

export async function fetchProfile(
  username: string,
): Promise<{ profile: ProfileView; repositories: RepositorySummary }> {
  return unwrap(api.get(`/github/${encodeURIComponent(username)}/profile`));
}

export async function fetchRepositories(
  username: string,
  filters: RepositoryFilters,
): Promise<RepositoryPageData> {
  const params: Record<string, string | number> = {
    page: filters.page,
    perPage: filters.perPage,
    sort: filters.sort,
    order: filters.order,
    type: filters.type,
    archived: filters.archived,
  };
  if (filters.language) params.language = filters.language;
  if (filters.q.trim()) params.q = filters.q.trim();

  const response = await api.get<ApiEnvelope<{ repositories: RepositoryView[]; filters: { languages: string[] } }>>(
    `/github/${encodeURIComponent(username)}/repositories`,
    { params },
  );

  const meta = (response.data.meta ?? {}) as unknown as RepositoryMeta;
  return {
    repositories: response.data.data.repositories,
    filters: response.data.data.filters,
    meta: {
      page: meta.page ?? filters.page,
      perPage: meta.perPage ?? filters.perPage,
      total: meta.total ?? response.data.data.repositories.length,
      totalPages: meta.totalPages ?? 1,
      hasNextPage: Boolean(meta.hasNextPage),
      hasPreviousPage: Boolean(meta.hasPreviousPage),
      fetchedRepositoryCount: meta.fetchedRepositoryCount ?? 0,
      repositoriesTruncated: Boolean(meta.repositoriesTruncated),
      sort: meta.sort ?? filters.sort,
      order: meta.order ?? filters.order,
    },
  };
}

export async function fetchLanguages(
  username: string,
): Promise<{ username: string; languages: LanguageAnalysis }> {
  return unwrap(api.get(`/github/${encodeURIComponent(username)}/languages`));
}

export async function fetchActivity(
  username: string,
): Promise<{ username: string; activity: ActivityAnalysis }> {
  return unwrap(api.get(`/github/${encodeURIComponent(username)}/activity`));
}

export async function fetchAnalytics(username: string): Promise<AnalyticsResult> {
  return unwrap<AnalyticsResult>(api.get(`/github/${encodeURIComponent(username)}/analytics`));
}

export async function fetchScore(
  username: string,
): Promise<{ username: string; score: ActivityScore; generatedAt: string }> {
  return unwrap(api.get(`/github/${encodeURIComponent(username)}/score`));
}

export async function fetchComparison(user1: string, user2: string): Promise<CompareResult> {
  return unwrap<CompareResult>(
    api.get('/github/compare', { params: { user1, user2 } }),
  );
}

export async function fetchContributions(
  username: string,
): Promise<{ username: string; contributions: GraphqlContributions; generatedAt: string }> {
  return unwrap(api.get(`/github/${encodeURIComponent(username)}/contributions`));
}

export async function fetchOrganizationDashboard(org: string): Promise<OrganizationDashboardData> {
  return unwrap<OrganizationDashboardData>(api.get(`/github/orgs/${encodeURIComponent(org)}/dashboard`));
}

export async function fetchOrganizationMembers(
  org: string,
): Promise<{ organization: string; members: OrgMember[]; memberCount: number; memberWarning: string | null }> {
  return unwrap(api.get(`/github/orgs/${encodeURIComponent(org)}/members`));
}

export function reportDownloadUrl(username: string, format: 'pdf' | 'csv'): string {
  return apiUrl(`/reports/${encodeURIComponent(username)}/${format}`);
}

export function githubProfileUrl(username: string): string {
  return `https://github.com/${username}`;
}
