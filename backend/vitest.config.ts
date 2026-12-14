import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-jwt-secret-with-at-least-32-characters',
      LOG_LEVEL: 'silent',
      FRONTEND_URL: 'http://localhost:5173',
      GITHUB_API_BASE_URL: 'https://api.github.com',
    },
  },
});
