import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const isTest = env.isTest;

function jsonLimiter(message: string, windowMs: number, max: number) {
  return rateLimit({
    windowMs,
    max: isTest ? 100_000 : max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => isTest,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message,
        },
      });
    },
  });
}

export const globalLimiter = jsonLimiter(
  'Too many requests from this IP. Please slow down and try again later.',
  15 * 60_000,
  600,
);

export const authLimiter = jsonLimiter(
  'Too many authentication attempts. Please try again in 15 minutes.',
  15 * 60_000,
  20,
);

export const analysisLimiter = jsonLimiter(
  'Too many analysis requests. GitHub data is cached, but please wait a minute and try again.',
  60_000,
  40,
);

export const reportLimiter = jsonLimiter(
  'Too many report downloads. Please try again in a few minutes.',
  15 * 60_000,
  30,
);
