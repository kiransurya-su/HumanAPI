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

    // Allow dynamic local Expo Web ports (e.g. 8081, 8082) during local development only
    if (
      env.NODE_ENV === 'development' &&
      /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
    ) {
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
