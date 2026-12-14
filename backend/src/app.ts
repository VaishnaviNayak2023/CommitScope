import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { apiRouter } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { sanitizeRequest } from './middleware/sanitize.middleware.js';
import { globalLimiter } from './middleware/rateLimit.middleware.js';
import { logger } from './utils/logger.js';
import { ApiError } from './utils/apiError.js';

const localDevOrigin = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const allowedOrigins = new Set([
  ...env.corsOrigins,
  ...(env.isProduction ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173']),
]);

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin) || (!env.isProduction && localDevOrigin.test(origin))) {
          return callback(null, true);
        }
        return callback(new ApiError(403, 'This origin is not allowed to access the API.', 'CORS_ORIGIN_DENIED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86_400,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  app.use(sanitizeRequest);
  app.use(globalLimiter);

  if (!env.isTest) {
    app.use(
      pinoHttp({
        logger,
        autoLogging: true,
        customLogLevel: (_req, res, error) => {
          if (error || res.statusCode >= 500) return 'error';
          if (res.statusCode >= 400) return 'warn';
          return 'info';
        },
      }),
    );
  }

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      data: {
        name: 'GitHub Profile Analyzer API',
        version: '1.0.0',
        documentation: '/api/health',
        endpoints: '/api/github/:username/dashboard',
      },
    });
  });

  app.get('/health', (_req, res) => res.redirect(307, '/api/health'));
  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
