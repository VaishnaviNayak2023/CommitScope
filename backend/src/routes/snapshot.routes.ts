import { Router } from 'express';
import * as snapshotController from '../controllers/snapshot.controller.js';
import { optionalAuth } from '../middleware/auth.middleware.js';
import { reportLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createSnapshotSchema, snapshotParamSchema } from '../validators/snapshot.validator.js';

export const snapshotRouter = Router();

snapshotRouter.post(
  '/',
  reportLimiter,
  optionalAuth,
  validate(createSnapshotSchema),
  snapshotController.create,
);

snapshotRouter.get(
  '/:snapshotId',
  reportLimiter,
  validate(snapshotParamSchema, 'params'),
  snapshotController.get,
);
