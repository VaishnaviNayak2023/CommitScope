import { api, apiUrl } from './api';
import type { ApiEnvelope, AuthUser } from '@/types/api';

export async function fetchGithubOauthStatus(): Promise<{ configured: boolean }> {
  const response = await api.get<ApiEnvelope<{ configured: boolean }>>('/auth/github/status');
  return response.data.data;
}

/** Full-page navigation target that starts the GitHub OAuth flow. */
export function githubOauthLoginUrl(): string {
  return apiUrl('/auth/github');
}

export async function fetchMe(): Promise<AuthUser> {
  const response = await api.get<ApiEnvelope<{ user: AuthUser }>>('/auth/me');
  return response.data.data.user;
}

export async function loginRequest(input: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const response = await api.post<ApiEnvelope<{ user: AuthUser }>>('/auth/login', input);
  return response.data.data.user;
}

export async function registerRequest(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const response = await api.post<ApiEnvelope<{ user: AuthUser }>>('/auth/register', input);
  return response.data.data.user;
}

export async function logoutRequest(): Promise<void> {
  await api.post('/auth/logout');
}
