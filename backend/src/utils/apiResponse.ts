import type { Response } from 'express';

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: Record<string, unknown>,
): Response<ApiResponse<T>> {
  return res.status(statusCode).json({ success: true, data, ...(meta ? { meta } : {}) });
}
