import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { requireUserId } from '../utils/authToken.js';
import { changeUserPassword, updateUserName } from '../services/auth.service.js';
import {
  clearHistory,
  deleteHistoryEntry,
  listHistory,
  listSavedProfiles,
  removeSavedProfile,
  saveProfile,
} from '../services/user.service.js';

export const getSavedProfiles = asyncHandler(async (req: Request, res: Response) => {
  const userId = requireUserId(req);
  const profiles = await listSavedProfiles(userId);
  sendSuccess(res, { profiles });
});

export const addSavedProfile = asyncHandler(async (req: Request, res: Response) => {
  const userId = requireUserId(req);
  const { githubUsername } = req.body as { githubUsername: string };
  const profile = await saveProfile(userId, githubUsername);
  sendSuccess(res, { profile }, 201);
});

export const deleteSavedProfile = asyncHandler(async (req: Request, res: Response) => {
  const userId = requireUserId(req);
  await removeSavedProfile(userId, String(req.params.username).toLowerCase());
  sendSuccess(res, { removed: true });
});

export const getSearchHistory = asyncHandler(async (req: Request, res: Response) => {
  const userId = requireUserId(req);
  const history = await listHistory(userId);
  sendSuccess(res, { history });
});

export const deleteSearchHistoryEntry = asyncHandler(async (req: Request, res: Response) => {
  const userId = requireUserId(req);
  await deleteHistoryEntry(userId, String(req.params.id));
  sendSuccess(res, { removed: true });
});

export const clearSearchHistory = asyncHandler(async (req: Request, res: Response) => {
  const userId = requireUserId(req);
  const removed = await clearHistory(userId);
  sendSuccess(res, { removed });
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const userId = requireUserId(req);
  const { name } = req.body as { name: string };
  const user = await updateUserName(userId, name);
  sendSuccess(res, { user });
});

export const updatePassword = asyncHandler(async (req: Request, res: Response) => {
  const userId = requireUserId(req);
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };
  await changeUserPassword(userId, currentPassword, newPassword);
  sendSuccess(res, { updated: true });
});
