import { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { githubRouter } from './github.routes.js';
import { userRouter } from './user.routes.js';
import { reportRouter } from './report.routes.js';
import { isDatabaseConnected } from '../config/database.js';
import { env } from '../config/env.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      environment: process.env.NODE_ENV ?? 'development',
      database: isDatabaseConnected() ? 'connected' : 'disconnected',
      githubTokenConfigured: env.githubConfigured,
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    },
  });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/github', githubRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/reports', reportRouter);
