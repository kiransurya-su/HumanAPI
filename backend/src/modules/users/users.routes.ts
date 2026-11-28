import { Router } from 'express';
import { requireSupabaseJwt } from '../../middleware/jwt-auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { usersController } from './users.controller';
import { updateProfileSchema } from './users.schemas';

export const usersRouter = Router();

usersRouter.use(requireSupabaseJwt);

usersRouter.get(
  '/me',
  asyncHandler((req, res) => usersController.getMe(req, res)),
);

usersRouter.patch(
  '/me',
  validateRequest({ body: updateProfileSchema }),
  asyncHandler((req, res) => usersController.updateMe(req, res)),
);
