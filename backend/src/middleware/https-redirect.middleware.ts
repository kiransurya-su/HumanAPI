import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

export function enforceHttpsInProduction(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (env.NODE_ENV !== 'production') {
    next();
    return;
  }

  // Allow internal container orchestrator health probes (Railway / Render / Docker HEALTHCHECK)
  if (req.method === 'GET' && req.path === '/health') {
    next();
    return;
  }

  const forwardedProto = req.headers['x-forwarded-proto'];
  const isHttps =
    req.secure ||
    forwardedProto === 'https' ||
    (typeof forwardedProto === 'string' &&
      forwardedProto
        .split(',')
        .map((s) => s.trim())
        .includes('https')) ||
    (Array.isArray(forwardedProto) && forwardedProto.includes('https'));

  if (!isHttps) {
    next(new AppError(403, 'HTTPS_REQUIRED', 'HTTPS is required in production'));
    return;
  }

  next();
}
