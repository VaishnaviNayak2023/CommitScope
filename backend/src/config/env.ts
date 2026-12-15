import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

/** Empty strings (common in copied .env.example files) mean "not set". */
const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(4000),
  MONGODB_URI: optionalNonEmptyString,
  JWT_SECRET: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().min(32, 'JWT_SECRET must be at least 32 characters').optional(),
  ),
  GITHUB_TOKEN: optionalNonEmptyString,
  FRONTEND_URL: z.string().min(1).default('http://localhost:5173'),
  GITHUB_API_BASE_URL: z.string().url().default('https://api.github.com'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  REDIS_URL: optionalNonEmptyString,
  GITHUB_OAUTH_CLIENT_ID: optionalNonEmptyString,
  GITHUB_OAUTH_CLIENT_SECRET: optionalNonEmptyString,
  GITHUB_OAUTH_CALLBACK_URL: optionalNonEmptyString,
  GITHUB_GRAPHQL_ENABLED: z.enum(['true', 'false']).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
  throw new Error(`Invalid environment configuration: ${issues}`);
}

const raw = parsed.data;
const isProduction = raw.NODE_ENV === 'production';
const isTest = raw.NODE_ENV === 'test';

if (isProduction && !raw.JWT_SECRET) {
  throw new Error('JWT_SECRET is required in production (min 32 characters).');
}

// Development-only ephemeral secret. Sessions are invalidated on restart.
const devSecret = 'dev-only-insecure-jwt-secret-change-me-000000000000';
const jwtSecret = raw.JWT_SECRET ?? devSecret;

if (!raw.JWT_SECRET && !isProduction && !isTest) {
  // eslint-disable-next-line no-console
  console.warn('[config] JWT_SECRET not set - using an ephemeral development secret.');
}

const corsOrigins = raw.FRONTEND_URL.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const env = {
  ...raw,
  JWT_SECRET: jwtSecret,
  isProduction,
  isTest,
  isDevelopment: raw.NODE_ENV === 'development',
  corsOrigins,
  primaryFrontendUrl: corsOrigins[0] ?? 'http://localhost:5173',
  githubConfigured: Boolean(raw.GITHUB_TOKEN),
  databaseConfigured: Boolean(raw.MONGODB_URI),
  redisConfigured: Boolean(raw.REDIS_URL),
  githubOauthConfigured: Boolean(raw.GITHUB_OAUTH_CLIENT_ID && raw.GITHUB_OAUTH_CLIENT_SECRET),
  graphqlEnabled: Boolean(raw.GITHUB_TOKEN) && raw.GITHUB_GRAPHQL_ENABLED !== 'false',
};
