import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  historyIdParamSchema,
  savedProfileSchema,
  usernameParamSchema,
} from '../validators/github.validator.js';
import { changePasswordSchema, updateProfileSchema } from '../validators/auth.validator.js';

export const userRouter = Router();

userRouter.use(requireAuth);

userRouter.get('/saved', userController.getSavedProfiles);
userRouter.post('/saved', validate(savedProfileSchema), userController.addSavedProfile);
userRouter.delete(
  '/saved/:username',
  validate(usernameParamSchema, 'params'),
  userController.deleteSavedProfile,
);

userRouter.get('/history', userController.getSearchHistory);
userRouter.delete('/history', userController.clearSearchHistory);
userRouter.delete(
  '/history/:id',
  validate(historyIdParamSchema, 'params'),
  userController.deleteSearchHistoryEntry,
);

userRouter.patch('/profile', validate(updateProfileSchema), userController.updateProfile);
userRouter.patch('/password', validate(changePasswordSchema), userController.updatePassword);
