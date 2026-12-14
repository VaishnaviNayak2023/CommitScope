import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchMe, loginRequest, logoutRequest, registerRequest } from '@/services/auth';
import { queryKeys } from '@/lib/queryKeys';
import type { AuthUser } from '@/types/api';
import { getApiStatusCode } from '@/services/api';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isLoggingIn: boolean;
  isRegistering: boolean;
  isLoggingOut: boolean;
  login: (input: { email: string; password: string }) => Promise<AuthUser>;
  register: (input: { name: string; email: string; password: string }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: queryKeys.auth,
    queryFn: async () => {
      try {
        return await fetchMe();
      } catch (error) {
        const status = getApiStatusCode(error);
        // 401 means signed out; 503 means accounts are unavailable (no DB).
        // The public analysis app stays fully usable in both cases.
        if (status === 401 || status === 403 || status === 503) return null;
        return null;
      }
    },
    retry: false,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

  const loginMutation = useMutation({
    mutationFn: loginRequest,
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.auth, user);
      void queryClient.invalidateQueries({ queryKey: queryKeys.saved });
      void queryClient.invalidateQueries({ queryKey: queryKeys.history });
    },
  });

  const registerMutation = useMutation({
    mutationFn: registerRequest,
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.auth, user);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: logoutRequest,
    onSuccess: () => {
      queryClient.setQueryData(queryKeys.auth, null);
      queryClient.removeQueries({ queryKey: queryKeys.saved });
      queryClient.removeQueries({ queryKey: queryKeys.history });
    },
  });

  const login = useCallback(
    async (input: { email: string; password: string }) => loginMutation.mutateAsync(input),
    [loginMutation],
  );

  const register = useCallback(
    async (input: { name: string; email: string; password: string }) =>
      registerMutation.mutateAsync(input),
    [registerMutation],
  );

  const logout = useCallback(async () => {
    await logoutMutation.mutateAsync();
  }, [logoutMutation]);

  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: data ?? null,
      isLoading,
      isLoggingIn: loginMutation.isPending,
      isRegistering: registerMutation.isPending,
      isLoggingOut: logoutMutation.isPending,
      login,
      register,
      logout,
      refresh,
    }),
    [
      data,
      isLoading,
      loginMutation.isPending,
      registerMutation.isPending,
      logoutMutation.isPending,
      login,
      register,
      logout,
      refresh,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
