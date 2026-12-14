import axios from 'axios';

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
const baseURL = rawBaseUrl && rawBaseUrl.length > 0 ? rawBaseUrl.replace(/\/$/, '') : '/api';

export const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 30_000,
  headers: { Accept: 'application/json' },
});

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: { message?: string; details?: Array<{ message?: string }> } }
      | undefined;
    if (data?.error?.message) {
      const details = data.error.details;
      if (Array.isArray(details) && details.length > 0 && details[0]?.message) {
        return `${data.error.message} ${details[0].message}`;
      }
      return data.error.message;
    }
    if (error.code === 'ECONNABORTED') {
      return 'The request timed out. GitHub or the API may be slow — please try again.';
    }
    if (!error.response) {
      return 'Could not reach the API. Check your connection and that the backend is running.';
    }
    if (error.response.status === 429) {
      return 'Rate limit reached. Please wait and try again.';
    }
    return `Request failed (HTTP ${error.response.status}). Please try again.`;
  }
  if (error instanceof Error) return error.message;
  return 'An unexpected error occurred.';
}

export function getApiErrorCode(error: unknown): string | null {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: { code?: string } } | undefined;
    return data?.error?.code ?? null;
  }
  return null;
}

export function getApiStatusCode(error: unknown): number | null {
  if (axios.isAxiosError(error)) return error.response?.status ?? null;
  return null;
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${baseURL}${normalized}`;
}
