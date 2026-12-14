import { Router } from 'express';
import * as reportController from '../controllers/report.controller.js';
import { reportLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { usernameParamSchema } from '../validators/github.validator.js';

export const reportRouter = Router();

reportRouter.use(reportLimiter);

reportRouter.get(
  '/:username/pdf',
  validate(usernameParamSchema, 'params'),
  reportController.downloadPdf,
);

reportRouter.get(
  '/:username/csv',
  validate(usernameParamSchema, 'params'),
  reportController.downloadCsv,
);
