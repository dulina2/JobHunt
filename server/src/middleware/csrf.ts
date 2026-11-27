import type { RequestHandler, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { signCsrfToken, verifyCsrfTokenPair } from '../utils/tokens.js';

export const CSRF_COOKIE_NAME = 'jobhunt_csrf';

export function issueCsrfToken(res: Response): string {
  const token = signCsrfToken();
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  });
  return token;
}

/**
 * Protects cookie-authenticated state-changing auth routes (/refresh, /logout)
 * using Origin verification + signed double-submit CSRF token check.
 */
export const verifyCsrf: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (origin && !env.CORS_ORIGINS.includes(origin)) {
    next(new AppError('Invalid request origin', 403, 'CSRF_ORIGIN_FORBIDDEN'));
    return;
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.get('x-csrf-token');

  if (!verifyCsrfTokenPair(cookieToken, headerToken)) {
    next(new AppError('Invalid or missing CSRF token', 403, 'CSRF_INVALID'));
    return;
  }

  next();
};
