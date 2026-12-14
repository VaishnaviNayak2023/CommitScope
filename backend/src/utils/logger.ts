import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.isTest ? 'silent' : env.LOG_LEVEL,
  base: { service: 'github-profile-analyzer-api' },
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]', 'password', 'passwordHash'],
    censor: '[redacted]',
  },
  transport:
    env.isDevelopment && !env.isTest
      ? { target: 'pino/file', options: { destination: 1 } }
      : undefined,
});
