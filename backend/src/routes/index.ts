import { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { githubRouter } from './github.routes.js';
import { userRouter } from './user.routes.js';
import { reportRouter } from './report.routes.js';
import { snapshotRouter } from './snapshot.routes.js';
import { isDatabaseConnected } from '../config/database.js';
import { env } from '../config/env.js';
import { githubService } from '../services/github.service.js';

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
      githubOauthConfigured: env.githubOauthConfigured,
      graphqlEnabled: env.graphqlEnabled,
      cache: githubService.getCacheStatus(),
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    },
  });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/github', githubRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/reports', reportRouter);
apiRouter.use('/snapshots', snapshotRouter);
