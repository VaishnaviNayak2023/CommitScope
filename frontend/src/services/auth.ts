import { api } from './api';
import type { ApiEnvelope, AuthUser } from '@/types/api';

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
