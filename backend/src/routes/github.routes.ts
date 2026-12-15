import { Router } from 'express';
import * as githubController from '../controllers/github.controller.js';
import { optionalAuth } from '../middleware/auth.middleware.js';
import { analysisLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { orgParamSchema, usernameParamSchema } from '../validators/github.validator.js';

export const githubRouter = Router();

githubRouter.use(analysisLimiter);

githubRouter.get('/compare', githubController.compareDevelopers);

githubRouter.get(
  '/orgs/:org/dashboard',
  validate(orgParamSchema, 'params'),
  githubController.getOrganizationDashboard,
);

githubRouter.get(
  '/orgs/:org/members',
  validate(orgParamSchema, 'params'),
  githubController.getOrganizationMembers,
);

githubRouter.get(
  '/:username/profile',
  validate(usernameParamSchema, 'params'),
  githubController.getProfile,
);

githubRouter.get(
  '/:username/repositories',
  validate(usernameParamSchema, 'params'),
  githubController.getRepositories,
);

githubRouter.get(
  '/:username/languages',
  validate(usernameParamSchema, 'params'),
  githubController.getLanguages,
);

githubRouter.get(
  '/:username/activity',
  validate(usernameParamSchema, 'params'),
  githubController.getActivity,
);

githubRouter.get(
  '/:username/analytics',
  validate(usernameParamSchema, 'params'),
  githubController.getAnalytics,
);

githubRouter.get(
  '/:username/score',
  validate(usernameParamSchema, 'params'),
  githubController.getScore,
);

githubRouter.get(
  '/:username/contributions',
  validate(usernameParamSchema, 'params'),
  githubController.getContributions,
);

githubRouter.get(
  '/:username/dashboard',
  optionalAuth,
  validate(usernameParamSchema, 'params'),
  githubController.getDashboard,
);
