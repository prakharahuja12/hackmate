import { Router, type Response } from 'express';
import { loginSchema, signupSchema } from '@hackmate/shared';
import { getEnv } from '../../config/env.js';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../../middleware/auth.js';
import { authRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import * as authService from './service.js';

function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  const env = getEnv();
  const common = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.COOKIE_SECURE,
  };
  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...common,
    path: '/',
    maxAge: 15 * 60 * 1000,
  });
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...common,
    path: '/api/v1/auth',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookies(res: Response) {
  const env = getEnv();
  const common = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.COOKIE_SECURE,
  };
  res.clearCookie(ACCESS_COOKIE_NAME, { ...common, path: '/' });
  res.clearCookie(REFRESH_COOKIE_NAME, { ...common, path: '/api/v1/auth' });
}

export const authRouter: Router = Router();

authRouter.post('/signup', authRateLimiter, validateBody(signupSchema), async (req, res, next) => {
  try {
    const result = await authService.signup(req.body);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(201).json({ user: result.user });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(200).json({ user: result.user });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const result = await authService.rotateRefreshToken(rawRefresh);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(200).json({ user: result.user });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logout(rawRefresh);
    clearAuthCookies(res);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
