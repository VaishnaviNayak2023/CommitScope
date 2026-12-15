import { randomBytes } from 'node:crypto';
import axios from 'axios';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';
import type { GithubProfileIdentity } from './auth.service.js';

export const OAUTH_STATE_COOKIE = 'gpa_oauth_state';
const STATE_ISSUER = 'github-profile-analyzer-oauth';
const STATE_TTL_SECONDS = 600;
const OAUTH_SCOPES = 'read:user user:email';
const TOKEN_URL = 'https://github.com/login/oauth/access_token';
const AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const API_BASE = 'https://api.github.com';

export interface OAuthHttpClient {
  post(url: string, body: unknown, config?: unknown): Promise<{ data: Record<string, unknown> }>;
  get(url: string, config?: unknown): Promise<{ data: unknown }>;
}

interface OAuthConfig {
  clientId?: string;
  clientSecret?: string;
}

function resolveConfig(config: OAuthConfig = {}): { clientId: string; clientSecret: string } {
  const clientId = config.clientId ?? env.GITHUB_OAUTH_CLIENT_ID;
  const clientSecret = config.clientSecret ?? env.GITHUB_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new ApiError(
      503,
      'GitHub sign-in is not configured on this server. Set GITHUB_OAUTH_CLIENT_ID and GITHUB_OAUTH_CLIENT_SECRET.',
      'GITHUB_OAUTH_NOT_CONFIGURED',
    );
  }
  return { clientId, clientSecret };
}

export function isGithubOauthConfigured(): boolean {
  return env.githubOauthConfigured;
}

/** Signed, short-lived OAuth state value (CSRF protection for the callback). */
export function createOAuthState(): string {
  const nonce = randomBytes(24).toString('base64url');
  return jwt.sign({ purpose: 'oauth-state', nonce }, env.JWT_SECRET, {
    expiresIn: STATE_TTL_SECONDS,
    issuer: STATE_ISSUER,
  });
}

export function verifyOAuthState(state: string | undefined): boolean {
  if (!state) return false;
  try {
    const payload = jwt.verify(state, env.JWT_SECRET, { issuer: STATE_ISSUER });
    return (
      typeof payload !== 'string' &&
      payload.purpose === 'oauth-state' &&
      typeof payload.nonce === 'string' &&
      payload.nonce.length > 0
    );
  } catch {
    return false;
  }
}

export function buildAuthorizeUrl(state: string, redirectUri: string, config: OAuthConfig = {}): string {
  const { clientId } = resolveConfig(config);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: OAUTH_SCOPES,
    state,
    allow_signup: 'true',
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

const defaultClient: OAuthHttpClient = axios as unknown as OAuthHttpClient;

export async function exchangeCodeForToken(
  code: string,
  redirectUri: string,
  client: OAuthHttpClient = defaultClient,
  config: OAuthConfig = {},
): Promise<string> {
  const { clientId, clientSecret } = resolveConfig(config);
  try {
    const response = await client.post(
      TOKEN_URL,
      { client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri },
      { headers: { Accept: 'application/json' }, timeout: 12_000 },
    );
    const accessToken = response.data?.access_token;
    if (typeof accessToken !== 'string' || accessToken.length === 0) {
      throw new ApiError(502, 'GitHub sign-in failed while exchanging the authorization code.', 'GITHUB_OAUTH_FAILED');
    }
    return accessToken;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    logger.warn({ message: error instanceof Error ? error.message : 'unknown' }, 'GitHub OAuth token exchange failed');
    throw new ApiError(502, 'GitHub sign-in failed while exchanging the authorization code.', 'GITHUB_OAUTH_FAILED');
  }
}

interface GithubOAuthUser {
  id?: unknown;
  login?: unknown;
  name?: unknown;
  email?: unknown;
}

interface GithubEmailEntry {
  email?: unknown;
  primary?: unknown;
  verified?: unknown;
}

export async function fetchGithubIdentity(
  accessToken: string,
  client: OAuthHttpClient = defaultClient,
): Promise<GithubProfileIdentity> {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'github-profile-analyzer/1.0',
  };

  let profile: GithubOAuthUser;
  try {
    const response = await client.get(`${API_BASE}/user`, { headers, timeout: 12_000 });
    profile = (response.data ?? {}) as GithubOAuthUser;
  } catch (error) {
    logger.warn(
      { message: error instanceof Error ? error.message : 'unknown' },
      'GitHub OAuth profile fetch failed',
    );
    throw new ApiError(502, 'GitHub sign-in failed while loading your GitHub profile.', 'GITHUB_OAUTH_FAILED');
  }

  if (typeof profile.id !== 'number' || typeof profile.login !== 'string') {
    throw new ApiError(502, 'GitHub returned an unexpected profile response.', 'GITHUB_OAUTH_FAILED');
  }

  let email = typeof profile.email === 'string' && profile.email.length > 0 ? profile.email : null;

  if (!email) {
    try {
      const emailsResponse = await client.get(`${API_BASE}/user/emails`, { headers, timeout: 12_000 });
      const entries = (Array.isArray(emailsResponse.data) ? emailsResponse.data : []) as GithubEmailEntry[];
      const primaryVerified = entries.find((entry) => entry.primary === true && entry.verified === true);
      const firstVerified = entries.find((entry) => entry.verified === true);
      const chosen = primaryVerified ?? firstVerified;
      email = typeof chosen?.email === 'string' ? chosen.email : null;
    } catch {
      email = null;
    }
  }

  if (!email) {
    throw new ApiError(
      400,
      'Your GitHub profile has no verified email address we can use for sign-in. Add a verified email to your GitHub account and try again.',
      'GITHUB_OAUTH_NO_EMAIL',
    );
  }

  return {
    githubId: profile.id,
    login: profile.login,
    name: typeof profile.name === 'string' ? profile.name : null,
    email,
  };
}
