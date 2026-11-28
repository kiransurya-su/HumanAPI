import type { Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { sendSuccess } from '../../utils/response';
import type { LoginInput, RefreshTokenInput, RegisterInput } from './auth.schemas';
import { authService } from './auth.service';

export class AuthController {
  async register(req: Request, res: Response): Promise<void> {
    const result = await authService.register(req.body as RegisterInput);
    sendSuccess(res, result, 201);
  }

  async login(req: Request, res: Response): Promise<void> {
    const result = await authService.login(req.body as LoginInput);
    sendSuccess(res, result);
  }

  async refresh(req: Request, res: Response): Promise<void> {
    const result = await authService.refresh(req.body as RefreshTokenInput);
    sendSuccess(res, result);
  }

  async logout(req: Request, res: Response): Promise<void> {
    if (!req.accessToken) {
      throw new AppError(401, 'UNAUTHORIZED', 'Missing access token');
    }
    await authService.logout(req.accessToken);
    sendSuccess(res, { loggedOut: true });
  }
}

export const authController = new AuthController();
