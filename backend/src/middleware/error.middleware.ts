import type { NextFunction, Request, Response } from 'express';
import { env, isDatabasePlaceholderConfig } from '../config/env';
import { logger } from '../config/logger';
import { AppError } from '../utils/errors';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ err, path: req.originalUrl, method: req.method }, err.message);
    }

    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  // Handle malformed JSON payloads cleanly without leaking parser internals
  if (
    err instanceof SyntaxError &&
    (err as { status?: unknown }).status === 400 &&
    'body' in err
  ) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Malformed JSON in request body',
      },
    });
    return;
  }

  if (
    isDatabasePlaceholderConfig &&
    err instanceof Error &&
    err.name.includes('PrismaClient')
  ) {
    res.status(503).json({
      error: {
        code: 'CONFIG_ERROR',
        message:
          'Database password not set yet in backend/.env. Replace [YOUR-PASSWORD] in DATABASE_URL and DIRECT_URL (from Supabase Connect -> ORM -> Prisma), then run `npx prisma migrate deploy --schema=backend/prisma/schema.prisma`.',
      },
    });
    return;
  }

  logger.error({ err, path: req.originalUrl, method: req.method }, 'Unhandled server error');

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message:
        env.NODE_ENV === 'production'
          ? 'An unexpected internal error occurred'
          : err instanceof Error
            ? err.message
            : 'Unknown error',
    },
  });
}
