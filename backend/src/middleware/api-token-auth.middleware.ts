import type { NextFunction, Request, Response } from 'express';
import { logger } from '../config/logger';
import { apiTokensRepository } from '../modules/api-tokens/api-tokens.repository';
import {
  parseAllowedFilters,
  parseEndpointSort,
  parseSelectedFields,
  type AllowedFilterRule,
  type EndpointSortConfig,
} from '../modules/endpoints/endpoints.schemas';
import { prisma } from '../services/prisma.service';
import { AppError, type ErrorCode } from '../utils/errors';
import {
  parseCollectionFields,
  type CollectionFieldDefinition,
} from '../utils/record-validator';
import { hashApiToken, isWellFormedHapiToken } from '../utils/token-crypto';

export interface PlaneBExecutionContext {
  startedAt: number;
  tokenId: string;
  userId: string;
  endpointId: string;
  collectionId: string;
  slug: string;
  selectedFields: string[];
  allowedFilters: AllowedFilterRule[];
  defaultSort: EndpointSortConfig | null;
  collectionFields: CollectionFieldDefinition[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      planeBContext?: PlaneBExecutionContext;
    }
  }
}

export async function recordPlaneBRequestLog(params: {
  userId: string;
  endpointId: string;
  tokenId: string | null;
  status: number;
  latencyMs: number;
  errorCode: ErrorCode | null;
}): Promise<void> {
  try {
    await prisma.apiRequestLog.create({
      data: {
        userId: params.userId,
        endpointId: params.endpointId,
        tokenId: params.tokenId,
        status: params.status,
        latencyMs: Math.max(0, Math.round(params.latencyMs)),
        errorCode: params.errorCode,
      },
    });
  } catch (logErr) {
    logger.warn({ err: logErr }, 'Failed to persist Plane B ApiRequestLog');
  }
}

function extractRawTokenFromHeaders(req: Request): string {
  // Never accept tokens in URL query strings (prevents leakage in proxy/CDN logs)
  if (req.query['token'] !== undefined || req.query['api_key'] !== undefined) {
    throw new AppError(
      401,
      'INVALID_TOKEN',
      'Pass API tokens via the Authorization Bearer header, never in the URL query string',
    );
  }

  const authHeader = req.headers.authorization;
  if (authHeader) {
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError(
        401,
        'INVALID_TOKEN',
        'Authorization header must use Bearer <hapi_token> format',
      );
    }
    return authHeader.slice('Bearer '.length).trim();
  }

  const xApiKey = req.headers['x-api-key'];
  if (typeof xApiKey === 'string' && xApiKey.trim().length > 0) {
    return xApiKey.trim();
  }

  throw new AppError(
    401,
    'INVALID_TOKEN',
    'Missing API token. Provide Authorization: Bearer hapi_<prefix>_<secret>',
  );
}

/**
 * Plane B Auth Middleware (`GET /v1/data/:slug`):
 * - Accepts ONLY scoped `hapi_*` tokens (rejects Plane A Supabase JWTs).
 * - Verifies SHA-256 hash, revocation, expiration, slug scope, and endpoint active state.
 */
export async function requireScopedApiToken(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const startedAt = Date.now();

  try {
    const rawToken = extractRawTokenFromHeaders(req);

    // Strict Plane A / Plane B separation: reject non-hapi tokens (including Supabase JWTs)
    if (!rawToken.startsWith('hapi_') || !isWellFormedHapiToken(rawToken)) {
      throw new AppError(
        401,
        'INVALID_TOKEN',
        'Invalid API token format. Expected a scoped hapi_<prefix>_<secret> token',
      );
    }

    const tokenHash = hashApiToken(rawToken);
    const tokenRecord = await apiTokensRepository.findByTokenHashForExecution(tokenHash);

    if (!tokenRecord) {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid API token');
    }

    const requestedSlug = (req.params['slug'] ?? '').toLowerCase();

    if (tokenRecord.revokedAt !== null) {
      await recordPlaneBRequestLog({
        userId: tokenRecord.userId,
        endpointId: tokenRecord.endpointId,
        tokenId: tokenRecord.id,
        status: 401,
        latencyMs: Date.now() - startedAt,
        errorCode: 'REVOKED_TOKEN',
      });
      throw new AppError(401, 'REVOKED_TOKEN', 'This API token has been revoked');
    }

    if (
      tokenRecord.expiresAt !== null &&
      tokenRecord.expiresAt.getTime() <= Date.now()
    ) {
      await recordPlaneBRequestLog({
        userId: tokenRecord.userId,
        endpointId: tokenRecord.endpointId,
        tokenId: tokenRecord.id,
        status: 401,
        latencyMs: Date.now() - startedAt,
        errorCode: 'EXPIRED_TOKEN',
      });
      throw new AppError(401, 'EXPIRED_TOKEN', 'This API token has expired');
    }

    if (tokenRecord.endpoint.slug !== requestedSlug) {
      await recordPlaneBRequestLog({
        userId: tokenRecord.userId,
        endpointId: tokenRecord.endpointId,
        tokenId: tokenRecord.id,
        status: 403,
        latencyMs: Date.now() - startedAt,
        errorCode: 'INVALID_TOKEN',
      });
      throw new AppError(
        403,
        'INVALID_TOKEN',
        `This API token is not scoped to '/v1/data/${requestedSlug}'`,
      );
    }

    if (!tokenRecord.endpoint.isActive) {
      await recordPlaneBRequestLog({
        userId: tokenRecord.userId,
        endpointId: tokenRecord.endpointId,
        tokenId: tokenRecord.id,
        status: 403,
        latencyMs: Date.now() - startedAt,
        errorCode: 'ENDPOINT_DISABLED',
      });
      throw new AppError(
        403,
        'ENDPOINT_DISABLED',
        `Endpoint '/v1/data/${requestedSlug}' is currently disabled`,
      );
    }

    if (!tokenRecord.endpoint.collection) {
      await recordPlaneBRequestLog({
        userId: tokenRecord.userId,
        endpointId: tokenRecord.endpointId,
        tokenId: tokenRecord.id,
        status: 404,
        latencyMs: Date.now() - startedAt,
        errorCode: 'COLLECTION_NOT_FOUND',
      });
      throw new AppError(
        404,
        'COLLECTION_NOT_FOUND',
        'Target collection was not found',
      );
    }

    req.planeBContext = {
      startedAt,
      tokenId: tokenRecord.id,
      userId: tokenRecord.userId,
      endpointId: tokenRecord.endpoint.id,
      collectionId: tokenRecord.endpoint.collection.id,
      slug: tokenRecord.endpoint.slug,
      selectedFields: parseSelectedFields(tokenRecord.endpoint.selectedFields),
      allowedFilters: parseAllowedFilters(tokenRecord.endpoint.allowedFilters),
      defaultSort: parseEndpointSort(tokenRecord.endpoint.sort),
      collectionFields: parseCollectionFields(tokenRecord.endpoint.collection.fields),
    };

    next();
  } catch (err) {
    next(err);
  }
}
