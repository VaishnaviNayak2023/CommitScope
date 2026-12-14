import type { Request } from 'express';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      validatedQuery?: unknown;
    }
  }
}

export type AuthenticatedRequest = Request & { userId: string };
