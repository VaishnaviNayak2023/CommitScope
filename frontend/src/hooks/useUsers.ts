import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addSavedProfile,
  clearSearchHistory,
  deleteHistoryEntry,
  deleteSavedProfile,
  fetchSavedProfiles,
  fetchSearchHistory,
} from '@/services/users';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/context/AuthContext';

export function useSavedProfiles() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.saved,
    queryFn: fetchSavedProfiles,
    enabled: Boolean(user),
    staleTime: 30_000,
  });
}

export function useSaveProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => addSavedProfile(username),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.saved });
    },
  });
}

export function useRemoveSavedProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => deleteSavedProfile(username),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.saved });
    },
  });
}

export function useSearchHistory() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.history,
    queryFn: fetchSearchHistory,
    enabled: Boolean(user),
    staleTime: 30_000,
  });
}

export function useDeleteHistoryEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteHistoryEntry(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.history });
    },
  });
}

export function useClearHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => clearSearchHistory(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.history });
    },
  });
}
