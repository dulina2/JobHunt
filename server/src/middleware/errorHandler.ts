import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
};

const DB_CONN_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  'PROTOCOL_CONNECTION_LOST',
  'ER_CON_COUNT_ERROR',
]);

function extractDbConnectionErrorCode(err: unknown, depth = 0): string | null {
  if (!err || typeof err !== 'object' || depth > 3) {
    return null;
  }

  const record = err as { code?: unknown; cause?: unknown; errors?: unknown };
  if (typeof record.code === 'string' && DB_CONN_ERROR_CODES.has(record.code)) {
    return record.code;
  }

  if (Array.isArray(record.errors)) {
    for (const nested of record.errors) {
      const code = extractDbConnectionErrorCode(nested, depth + 1);
      if (code) return code;
    }
  }

  if (record.cause) {
    return extractDbConnectionErrorCode(record.cause, depth + 1);
  }

  return null;
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (err instanceof AppError && err.isOperational) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  const dbErrorCode = extractDbConnectionErrorCode(err);
  if (dbErrorCode) {
    logger.warn('MySQL service unavailable', {
      method: req.method,
      path: req.originalUrl,
      code: dbErrorCode,
    });
    res.status(503).json({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message:
          'Database connection unavailable. Start MySQL 8 (docker compose up -d) and run npm run db:setup.',
      },
    });
    return;
  }

  logger.error('Unhandled server error', {
    method: req.method,
    path: req.originalUrl,
    errorName: err instanceof Error ? err.name : 'UnknownError',
    ...(env.NODE_ENV !== 'production' && err instanceof Error ? { detail: err.message } : {}),
  });

  // Never leak stack traces or internal errors to clients
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
  });
};
