import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { AppError } from './error.js';

export interface AccessTokenPayload {
  sub: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const ACCESS_COOKIE_NAME = 'hm_access';
export const REFRESH_COOKIE_NAME = 'hm_refresh';

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
  if (!token) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required'));
    return;
  }

  try {
    const env = getEnv();
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    if (!payload.sub) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Invalid token'));
      return;
    }
    req.userId = payload.sub;
    next();
  } catch {
    next(new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired session'));
  }
}
