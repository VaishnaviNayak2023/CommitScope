import { describe, expect, it, vi } from 'vitest';
import {
  buildAuthorizeUrl,
  createOAuthState,
  exchangeCodeForToken,
  fetchGithubIdentity,
  isGithubOauthConfigured,
  verifyOAuthState,
  type OAuthHttpClient,
} from '../src/services/githubOAuth.service.js';
import { ApiError } from '../src/utils/apiError.js';

const testConfig = { clientId: 'test-client-id', clientSecret: 'test-client-secret' };

describe('GitHub OAuth configuration', () => {
  it('reports unconfigured when OAuth env vars are absent (default test env)', () => {
    expect(isGithubOauthConfigured()).toBe(false);
  });

  it('builds an authorize URL with state, scopes and redirect URI', () => {
    const url = buildAuthorizeUrl(createOAuthState(), 'http://localhost:4000/api/auth/github/callback', testConfig);
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(parsed.searchParams.get('client_id')).toBe('test-client-id');
    expect(parsed.searchParams.get('state')).toBeTruthy();
    expect(parsed.searchParams.get('scope')).toContain('read:user');
    expect(parsed.searchParams.get('redirect_uri')).toContain('/api/auth/github/callback');
  });

  it('round-trips signed state and rejects tampered states', () => {
    const state = createOAuthState();
    expect(verifyOAuthState(state)).toBe(true);
    expect(verifyOAuthState(`${state}x`)).toBe(false);
    expect(verifyOAuthState('not-a-jwt')).toBe(false);
    expect(verifyOAuthState(undefined)).toBe(false);
  });
});

describe('GitHub OAuth token exchange and identity', () => {
  it('exchanges a code for an access token', async () => {
    const post = vi.fn().mockResolvedValue({ data: { access_token: 'gho_test' } });
    const client = { post, get: vi.fn() } as unknown as OAuthHttpClient;

    await expect(
      exchangeCodeForToken('code-1', 'http://localhost:4000/api/auth/github/callback', client, testConfig),
    ).resolves.toBe('gho_test');
    expect(post).toHaveBeenCalledWith(
      'https://github.com/login/oauth/access_token',
      expect.objectContaining({ code: 'code-1', client_id: 'test-client-id' }),
      expect.anything(),
    );
  });

  it('maps a token-exchange error payload to a 502 without leaking details', async () => {
    const client = {
      post: vi.fn().mockResolvedValue({ data: { error: 'bad_verification_code' } }),
      get: vi.fn(),
    } as unknown as OAuthHttpClient;

    const error = await exchangeCodeForToken('bad', 'http://localhost/cb', client, testConfig).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).statusCode).toBe(502);
    expect((error as ApiError).code).toBe('GITHUB_OAUTH_FAILED');
  });

  it('prefers the primary verified email when the profile email is private', async () => {
    const get = vi.fn(async (url: string) => {
      if (url.endsWith('/user/emails')) {
        return {
          data: [
            { email: 'secondary@example.com', primary: false, verified: true },
            { email: 'primary@example.com', primary: true, verified: true },
          ],
        };
      }
      return { data: { id: 42, login: 'octocat', name: 'The Octocat', email: null } };
    });
    const client = { post: vi.fn(), get } as unknown as OAuthHttpClient;

    const identity = await fetchGithubIdentity('gho_test', client);
    expect(identity).toEqual({ githubId: 42, login: 'octocat', name: 'The Octocat', email: 'primary@example.com' });
  });
});
