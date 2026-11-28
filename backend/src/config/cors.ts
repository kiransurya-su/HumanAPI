import type { CorsOptions } from 'cors';
import { env } from './env';
import { AppError } from '../utils/errors';

export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    // Native mobile clients (React Native / cURL / server-to-server) send no Origin header
    if (!origin) {
      callback(null, true);
      return;
    }

    if (env.CORS_ORIGINS.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new AppError(403, 'FORBIDDEN', 'Origin is not permitted by CORS policy'));
  },
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Request-Id'],
  credentials: true,
  maxAge: 86400,
};
