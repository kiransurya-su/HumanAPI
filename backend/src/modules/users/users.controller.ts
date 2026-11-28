import type { Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { sendSuccess } from '../../utils/response';
import { usersService } from './users.service';
import type { UpdateProfileInput } from './users.schemas';

export class UsersController {
  async getMe(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const profile = await usersService.getProfile(req.authUser.id);
    sendSuccess(res, profile);
  }

  async updateMe(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const updated = await usersService.updateProfile(
      req.authUser.id,
      req.body as UpdateProfileInput,
    );
    sendSuccess(res, updated);
  }
}

export const usersController = new UsersController();
