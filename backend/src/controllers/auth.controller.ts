import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { clearAuthCookie, requireUserId, setAuthCookie } from '../utils/authToken.js';
import { findOrCreateGithubUser, getUserById, loginUser, registerUser } from '../services/auth.service.js';
import {
  buildAuthorizeUrl,
  createOAuthState,
  exchangeCodeForToken,
  fetchGithubIdentity,
  isGithubOauthConfigured,
  OAUTH_STATE_COOKIE,
  verifyOAuthState,
} from '../services/githubOAuth.service.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as RegisterInput;
  const { user, token } = await registerUser(input);
  setAuthCookie(res, token);
  sendSuccess(res, { user }, 201);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as LoginInput;
  const { user, token } = await loginUser(input);
  setAuthCookie(res, token);
  sendSuccess(res, { user });
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  clearAuthCookie(res);
  sendSuccess(res, { loggedOut: true });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const userId = requireUserId(req);
  const user = await getUserById(userId);
  sendSuccess(res, { user });
});

export const githubStatus = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, { configured: isGithubOauthConfigured() });
});

function oauthCallbackUrl(req: Request): string {
  return (
    env.GITHUB_OAUTH_CALLBACK_URL ??
    `${req.protocol}://${req.get('host')}/api/auth/github/callback`
  );
}

function frontendUrl(path: string): string {
  return `${env.primaryFrontendUrl}${path}`;
}

export const githubLogin = asyncHandler(async (req: Request, res: Response) => {
  if (!isGithubOauthConfigured()) {
    throw new ApiError(
      503,
      'GitHub sign-in is not configured on this server. Set GITHUB_OAUTH_CLIENT_ID and GITHUB_OAUTH_CLIENT_SECRET.',
      'GITHUB_OAUTH_NOT_CONFIGURED',
    );
  }
  const state = createOAuthState();
  res.cookie(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000,
    path: '/api/auth',
  });
  res.redirect(302, buildAuthorizeUrl(state, oauthCallbackUrl(req)));
});

export const githubCallback = asyncHandler(async (req: Request, res: Response) => {
  const clearStateCookie = () => {
    res.clearCookie(OAUTH_STATE_COOKIE, { path: '/api/auth' });
  };

  const code = typeof req.query.code === 'string' ? req.query.code : null;
  const state = typeof req.query.state === 'string' ? req.query.state : null;
  const cookieState = (req.cookies as Record<string, string> | undefined)?.[OAUTH_STATE_COOKIE];

  if (req.query.error || !code || !state || !verifyOAuthState(state) || state !== cookieState) {
    clearStateCookie();
    res.redirect(302, frontendUrl('/login?oauthError=invalid_state'));
    return;
  }

  try {
    const redirectUri = oauthCallbackUrl(req);
    const accessToken = await exchangeCodeForToken(code, redirectUri);
    const identity = await fetchGithubIdentity(accessToken);
    const { token } = await findOrCreateGithubUser(identity);
    clearStateCookie();
    setAuthCookie(res, token);
    res.redirect(302, frontendUrl('/'));
  } catch (error) {
    clearStateCookie();
    logger.warn(
      { code: error instanceof ApiError ? error.code : 'UNKNOWN' },
      'GitHub OAuth callback failed',
    );
    const reason = error instanceof ApiError ? error.code : 'GITHUB_OAUTH_FAILED';
    res.redirect(302, frontendUrl(`/login?oauthError=${encodeURIComponent(reason)}`));
  }
});
