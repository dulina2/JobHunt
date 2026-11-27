import type { RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function createAuthRateLimiter(maxRequests: number, message: string): RequestHandler {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'test' ? maxRequests * 5 : maxRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message,
      },
    },
  });
}

export const loginRateLimiter: RequestHandler = createAuthRateLimiter(
  10,
  'Too many login attempts from this IP. Please try again in 15 minutes.',
);

export const registerRateLimiter: RequestHandler = createAuthRateLimiter(
  5,
  'Too many registration attempts from this IP. Please try again later.',
);

export const refreshRateLimiter: RequestHandler = createAuthRateLimiter(
  30,
  'Too many session refresh requests. Please slow down.',
);

export const apiGeneralRateLimiter: RequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please try again later.',
    },
  },
});
