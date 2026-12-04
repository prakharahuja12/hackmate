import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from './error.js';

function hasForbiddenKeys(val: unknown): boolean {
  if (val === null || typeof val !== 'object') return false;
  if (Array.isArray(val)) {
    return val.some(hasForbiddenKeys);
  }
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (k.startsWith('$') || k.includes('.')) return true;
    if (hasForbiddenKeys(v)) return true;
  }
  return false;
}

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (hasForbiddenKeys(req.body)) {
      next(new AppError(400, 'VALIDATION', 'Invalid key in request body'));
      return;
    }
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (hasForbiddenKeys(req.query)) {
      next(new AppError(400, 'VALIDATION', 'Invalid key in query parameters'));
      return;
    }
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    res.locals.query = parsed.data;
    next();
  };
}
