import type { Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { sendSuccess } from '../../utils/response';
import type {
  CreateEndpointInput,
  EndpointLogsQuery,
  EndpointPreviewQuery,
  ListEndpointsQuery,
  PreviewDraftEndpointInput,
  UpdateEndpointInput,
} from './endpoints.schemas';
import { endpointsService } from './endpoints.service';

function resolveRequestBaseUrl(req: Request): string {
  const proto = req.protocol || 'http';
  const host = req.get('host') || 'localhost:4000';
  return `${proto}://${host}`;
}

export class EndpointsController {
  async list(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { collectionId } = req.query as unknown as ListEndpointsQuery;
    const endpoints = await endpointsService.listEndpoints(req.authUser.id, collectionId);
    sendSuccess(res, endpoints);
  }

  async getById(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const endpoint = await endpointsService.getEndpointById(
      req.params['id']!,
      req.authUser.id,
    );
    sendSuccess(res, endpoint);
  }

  async create(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const created = await endpointsService.createEndpoint(
      req.authUser.id,
      req.body as CreateEndpointInput,
    );
    sendSuccess(res, created, 201);
  }

  async update(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const updated = await endpointsService.updateEndpoint(
      req.params['id']!,
      req.authUser.id,
      req.body as UpdateEndpointInput,
    );
    sendSuccess(res, updated);
  }

  async remove(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    await endpointsService.deleteEndpoint(req.params['id']!, req.authUser.id);
    sendSuccess(res, { deleted: true });
  }

  async previewSaved(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const query = req.query as unknown as EndpointPreviewQuery;
    const preview = await endpointsService.previewSavedEndpoint(
      req.params['id']!,
      req.authUser.id,
      query,
      resolveRequestBaseUrl(req),
    );
    sendSuccess(res, preview);
  }

  async previewDraft(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const preview = await endpointsService.previewDraftEndpoint(
      req.authUser.id,
      req.body as PreviewDraftEndpointInput,
      resolveRequestBaseUrl(req),
    );
    sendSuccess(res, preview);
  }

  async listLogs(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const query = req.query as unknown as EndpointLogsQuery;
    const result = await endpointsService.listEndpointLogs(
      req.params['id']!,
      req.authUser.id,
      query,
    );
    res.status(200).json(result);
  }
}

export const endpointsController = new EndpointsController();
