import { api } from './api';
import type { ApiEnvelope, AuthUser, HistoryEntry, SavedProfileEntry } from '@/types/api';

export async function fetchSavedProfiles(): Promise<SavedProfileEntry[]> {
  const response = await api.get<ApiEnvelope<{ profiles: SavedProfileEntry[] }>>('/users/saved');
  return response.data.data.profiles;
}

export async function addSavedProfile(githubUsername: string): Promise<SavedProfileEntry> {
  const response = await api.post<ApiEnvelope<{ profile: SavedProfileEntry }>>('/users/saved', {
    githubUsername,
  });
  return response.data.data.profile;
}

export async function deleteSavedProfile(githubUsername: string): Promise<void> {
  await api.delete(`/users/saved/${encodeURIComponent(githubUsername)}`);
}

export async function fetchSearchHistory(): Promise<HistoryEntry[]> {
  const response = await api.get<ApiEnvelope<{ history: HistoryEntry[] }>>('/users/history');
  return response.data.data.history;
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  await api.delete(`/users/history/${encodeURIComponent(id)}`);
}

export async function clearSearchHistory(): Promise<void> {
  await api.delete('/users/history');
}

export async function updateName(name: string): Promise<AuthUser> {
  const response = await api.patch<ApiEnvelope<{ user: AuthUser }>>('/users/profile', { name });
  return response.data.data.user;
}

export async function updatePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  await api.patch('/users/password', input);
}
