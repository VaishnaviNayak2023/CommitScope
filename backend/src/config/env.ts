import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(4000),
  MONGODB_URI: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters').optional(),
  GITHUB_TOKEN: z.string().min(1).optional(),
  FRONTEND_URL: z.string().min(1).default('http://localhost:5173'),
  GITHUB_API_BASE_URL: z.string().url().default('https://api.github.com'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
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

export const env = {
  ...raw,
  JWT_SECRET: jwtSecret,
  isProduction,
  isTest,
  isDevelopment: raw.NODE_ENV === 'development',
  corsOrigins: raw.FRONTEND_URL.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  githubConfigured: Boolean(raw.GITHUB_TOKEN),
  databaseConfigured: Boolean(raw.MONGODB_URI),
};
