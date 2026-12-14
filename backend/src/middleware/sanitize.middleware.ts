import type { NextFunction, Request, Response } from 'express';

const FORBIDDEN_KEY = /(^|[.$])[$.]/;

/** Recursively strips MongoDB operator/dotted keys from body and params (NoSQL injection defense). */
function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 8) return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeValue(item, depth + 1));
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('$') || FORBIDDEN_KEY.test(key)) continue;
      clean[key] = sanitizeValue(child, depth + 1);
    }
    return clean;
  }
  return value;
}

export function sanitizeRequest(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params) as typeof req.params;
  }
  next();
}
