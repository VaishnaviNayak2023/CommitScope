import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { clearAuthCookie, requireUserId, setAuthCookie } from '../utils/authToken.js';
import { getUserById, loginUser, registerUser } from '../services/auth.service.js';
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
