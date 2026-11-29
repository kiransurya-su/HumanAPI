import type { Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { sendSuccess } from '../../utils/response';
import type {
  CreateApiTokenInput,
  DeleteApiTokenQuery,
} from './api-tokens.schemas';
import { apiTokensService } from './api-tokens.service';

export class ApiTokensController {
  async listByEndpoint(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const tokens = await apiTokensService.listEndpointTokens(
      req.params['id']!,
      req.authUser.id,
    );
    sendSuccess(res, tokens);
  }

  async listAll(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const tokens = await apiTokensService.listUserTokens(req.authUser.id);
    sendSuccess(res, tokens);
  }

  async createForEndpoint(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const issued = await apiTokensService.createToken(
      req.params['id']!,
      req.authUser.id,
      req.body as CreateApiTokenInput,
    );
    sendSuccess(res, issued, 201);
  }

  async revoke(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const token = await apiTokensService.revokeToken(
      req.params['id']!,
      req.authUser.id,
    );
    sendSuccess(res, token);
  }

  async regenerate(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const issued = await apiTokensService.regenerateToken(
      req.params['id']!,
      req.authUser.id,
    );
    sendSuccess(res, issued, 201);
  }

  async remove(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { permanent } = req.query as unknown as DeleteApiTokenQuery;
    const result = await apiTokensService.deleteOrRevokeToken(
      req.params['id']!,
      req.authUser.id,
      Boolean(permanent),
    );
    sendSuccess(res, result);
  }
}

export const apiTokensController = new ApiTokensController();
