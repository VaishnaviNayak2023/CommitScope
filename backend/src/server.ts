import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { githubService } from './services/github.service.js';
import { logger } from './utils/logger.js';

async function startServer(): Promise<void> {
  try {
    await connectDatabase();
  } catch (error) {
    logger.error({ err: error }, 'Database connection failed during startup');
    if (env.isProduction) process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        environment: env.NODE_ENV,
        databaseConfigured: env.databaseConfigured,
        githubTokenConfigured: env.githubConfigured,
        githubOauthConfigured: env.githubOauthConfigured,
        graphqlEnabled: env.graphqlEnabled,
        cacheBackend: githubService.getCacheStatus().backend,
        corsOrigins: env.corsOrigins,
      },
      `GitHub Profile Analyzer API listening on http://localhost:${env.PORT}`,
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully');
    const forceExit = setTimeout(() => {
      logger.error('Graceful shutdown timed out; forcing exit');
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close(async () => {
      try {
        githubService.stop();
        await disconnectDatabase();
      } finally {
        clearTimeout(forceExit);
        process.exit(0);
      }
    });
  };

  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  process.once('SIGINT', () => void shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error({ err: reason }, 'Unhandled promise rejection');
  });

  process.on('uncaughtException', (error) => {
    logger.fatal({ err: error }, 'Uncaught exception');
    if (env.isProduction) process.exit(1);
  });
}

void startServer();
