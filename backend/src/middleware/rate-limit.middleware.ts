import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import { env } from '../config/env';

export const authRateLimiter = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  max: env.NODE_ENV === 'test' ? 1000 : env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please try again later.',
    },
  },
});

export const managementRateLimiter = rateLimit({
  windowMs: env.API_RATE_LIMIT_WINDOW_MS,
  max: env.NODE_ENV === 'test' ? 2000 : env.API_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests to the Management API. Please slow down.',
    },
  },
});

export const publicDataRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 2000 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator(req: Request): string {
    return req.planeBContext?.tokenId ?? req.ip ?? 'anonymous';
  },
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'API token rate limit exceeded (60 requests/min). Please slow down.',
    },
  },
});
