import { Router } from 'express';
import { requireSupabaseJwt } from '../../middleware/jwt-auth.middleware';
import { authRateLimiter } from '../../middleware/rate-limit.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { authController } from './auth.controller';
import { loginSchema, refreshTokenSchema, registerSchema } from './auth.schemas';

export const authRouter = Router();

authRouter.use(authRateLimiter);

authRouter.post(
  '/register',
  validateRequest({ body: registerSchema }),
  asyncHandler((req, res) => authController.register(req, res)),
);

authRouter.post(
  '/login',
  validateRequest({ body: loginSchema }),
  asyncHandler((req, res) => authController.login(req, res)),
);

authRouter.post(
  '/refresh',
  validateRequest({ body: refreshTokenSchema }),
  asyncHandler((req, res) => authController.refresh(req, res)),
);

authRouter.post(
  '/logout',
  requireSupabaseJwt,
  asyncHandler((req, res) => authController.logout(req, res)),
);
