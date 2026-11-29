import pino from 'pino';
import { env } from './env';

export const REDACTED_PATHS = [
  'req.headers.authorization',
  'req.headers["x-api-key"]',
  'req.headers.cookie',
  'req.query.token',
  'req.query.api_key',
  'res.headers["set-cookie"]',
  'headers.authorization',
  'headers["x-api-key"]',
  'authorization',
  'token',
  'rawToken',
  'accessToken',
  'refreshToken',
  'tokenHash',
  'secret',
  'password',
  'SUPABASE_SECRET_KEY',
  '*.authorization',
  '*.token',
  '*.rawToken',
  '*.accessToken',
  '*.refreshToken',
  '*.tokenHash',
  '*.secret',
  '*.password',
];

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: REDACTED_PATHS,
    censor: '[REDACTED]',
  },
  ...(env.NODE_ENV === 'development'
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      }
    : {}),
});
