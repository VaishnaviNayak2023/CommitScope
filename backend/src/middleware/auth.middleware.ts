import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/apiError.js';
import { extractTokenFromRequest, verifyToken } from '../utils/authToken.js';

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractTokenFromRequest(req);
  if (token) {
    const payload = verifyToken(token);
    if (payload) req.userId = payload.sub;
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractTokenFromRequest(req);
  const payload = token ? verifyToken(token) : null;
  if (!payload) {
    next(ApiError.unauthorized());
    return;
  }
  req.userId = payload.sub;
  next();
}
