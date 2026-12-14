import { useQuery, keepPreviousData } from '@tanstack/react-query';
import {
  fetchActivity,
  fetchComparison,
  fetchDashboard,
  fetchLanguages,
  fetchRepositories,
} from '@/services/github';
import { queryKeys } from '@/lib/queryKeys';
import type { RepositoryFilters } from '@/types/api';

export function useDashboard(username: string | undefined) {
  return useQuery({
    queryKey: queryKeys.dashboard(username ?? ''),
    queryFn: () => fetchDashboard(username as string),
    enabled: Boolean(username),
    staleTime: 60_000,
  });
}

export function useRepositories(username: string | undefined, filters: RepositoryFilters) {
  return useQuery({
    queryKey: queryKeys.repositories(username ?? '', filters),
    queryFn: () => fetchRepositories(username as string, filters),
    enabled: Boolean(username),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useLanguages(username: string | undefined) {
  return useQuery({
    queryKey: queryKeys.languages(username ?? ''),
    queryFn: () => fetchLanguages(username as string),
    enabled: Boolean(username),
    staleTime: 60_000,
  });
}

export function useActivity(username: string | undefined) {
  return useQuery({
    queryKey: queryKeys.activity(username ?? ''),
    queryFn: () => fetchActivity(username as string),
    enabled: Boolean(username),
    staleTime: 60_000,
  });
}

export function useComparison(user1: string | undefined, user2: string | undefined) {
  return useQuery({
    queryKey: queryKeys.compare(user1 ?? '', user2 ?? ''),
    queryFn: () => fetchComparison(user1 as string, user2 as string),
    enabled: Boolean(user1 && user2 && user1 !== user2),
    staleTime: 60_000,
  });
}
