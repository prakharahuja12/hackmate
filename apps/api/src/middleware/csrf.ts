import type { NextFunction, Request, Response } from 'express';
import { getEnv } from '../config/env.js';
import { AppError } from './error.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    next();
    return;
  }

  const xRequestedWith = req.get('X-Requested-With');
  if (!xRequestedWith) {
    next(new AppError(403, 'CSRF_MISSING_HEADER', 'Missing X-Requested-With header'));
    return;
  }

  const origin = req.get('Origin');
  if (origin) {
    const env = getEnv();
    const allowed = new Set([env.APP_ORIGIN, `http://localhost:${env.PORT}`]);
    if (env.NODE_ENV === 'development') {
      allowed.add('http://localhost:5173');
    }
    if (!allowed.has(origin)) {
      next(new AppError(403, 'CSRF_INVALID_ORIGIN', 'Origin not allowed'));
      return;
    }
  }

  next();
}
