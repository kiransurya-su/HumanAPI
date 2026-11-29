import { AppError } from '../../utils/errors';
import { generateScopedApiToken } from '../../utils/token-crypto';
import {
  apiTokensRepository,
  type ApiTokenWithEndpointSummary,
} from './api-tokens.repository';
import type { CreateApiTokenInput } from './api-tokens.schemas';

export type ApiTokenStatus = 'active' | 'revoked' | 'expired';

export interface ApiTokenDto {
  id: string;
  userId: string;
  endpointId: string;
  endpointName: string;
  endpointSlug: string;
  endpointPath: string;
  name: string;
  prefix: string;
  maskedPreview: string;
  status: ApiTokenStatus;
  expiresAt: Date | null;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
  createdAt: Date;
}

export interface IssuedApiTokenResult {
  token: ApiTokenDto;
  /** Returned ONCE at creation / regeneration time; never persisted in plaintext */
  rawToken: string;
}

function computeTokenStatus(row: {
  revokedAt: Date | null;
  expiresAt: Date | null;
}): ApiTokenStatus {
  if (row.revokedAt !== null) {
    return 'revoked';
  }
  if (row.expiresAt !== null && row.expiresAt.getTime() <= Date.now()) {
    return 'expired';
  }
  return 'active';
}

function toApiTokenDto(row: ApiTokenWithEndpointSummary): ApiTokenDto {
  return {
    id: row.id,
    userId: row.userId,
    endpointId: row.endpointId,
    endpointName: row.endpoint.name,
    endpointSlug: row.endpoint.slug,
    endpointPath: `/v1/data/${row.endpoint.slug}`,
    name: row.name,
    prefix: row.prefix,
    maskedPreview: `${row.prefix}_••••••••••••••••`,
    status: computeTokenStatus(row),
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    lastUsedAt: row.lastUsedAt,
    createdAt: row.createdAt,
  };
}

function resolveExpiryDate(input: CreateApiTokenInput): Date | null {
  if (input.expiresAt) {
    return new Date(input.expiresAt);
  }
  if (input.expiresInDays !== undefined && input.expiresInDays !== null) {
    return new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);
  }
  return null;
}

export class ApiTokensService {
  async listEndpointTokens(
    endpointId: string,
    userId: string,
  ): Promise<ApiTokenDto[]> {
    const ownedEndpoint = await apiTokensRepository.findOwnedEndpoint(
      endpointId,
      userId,
    );
    if (!ownedEndpoint) {
      throw new AppError(404, 'NOT_FOUND', 'Custom endpoint not found');
    }

    const rows = await apiTokensRepository.listByEndpointAndUser(endpointId, userId);
    return rows.map(toApiTokenDto);
  }

  async listUserTokens(userId: string): Promise<ApiTokenDto[]> {
    const rows = await apiTokensRepository.listAllByUser(userId);
    return rows.map(toApiTokenDto);
  }

  async createToken(
    endpointId: string,
    userId: string,
    input: CreateApiTokenInput,
  ): Promise<IssuedApiTokenResult> {
    const ownedEndpoint = await apiTokensRepository.findOwnedEndpoint(
      endpointId,
      userId,
    );
    if (!ownedEndpoint) {
      throw new AppError(404, 'NOT_FOUND', 'Custom endpoint not found');
    }

    const { rawToken, prefix, tokenHash } = generateScopedApiToken();
    const expiresAt = resolveExpiryDate(input);

    const created = await apiTokensRepository.createTokenRecord({
      userId,
      endpointId: ownedEndpoint.id,
      name: input.name,
      prefix,
      tokenHash,
      expiresAt,
    });

    return {
      token: toApiTokenDto(created),
      rawToken,
    };
  }

  async revokeToken(tokenId: string, userId: string): Promise<ApiTokenDto> {
    const revoked = await apiTokensRepository.revokeTokenForUser(tokenId, userId);
    if (!revoked) {
      throw new AppError(404, 'NOT_FOUND', 'API token not found');
    }
    return toApiTokenDto(revoked);
  }

  async regenerateToken(
    tokenId: string,
    userId: string,
  ): Promise<IssuedApiTokenResult> {
    const existing = await apiTokensRepository.findByIdAndUser(tokenId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'API token not found');
    }

    const { rawToken, prefix, tokenHash } = generateScopedApiToken();
    const nextExpiry =
      existing.expiresAt && existing.expiresAt.getTime() > Date.now()
        ? existing.expiresAt
        : null;

    const replacement = await apiTokensRepository.rotateTokenInTransaction({
      oldTokenId: existing.id,
      userId,
      endpointId: existing.endpointId,
      name: existing.name,
      expiresAt: nextExpiry,
      newPrefix: prefix,
      newTokenHash: tokenHash,
    });

    return {
      token: toApiTokenDto(replacement),
      rawToken,
    };
  }

  async deleteOrRevokeToken(
    tokenId: string,
    userId: string,
    permanent: boolean,
  ): Promise<{ deleted: boolean; revoked: boolean; token?: ApiTokenDto }> {
    if (permanent) {
      const removed = await apiTokensRepository.hardDeleteForUser(tokenId, userId);
      if (!removed) {
        throw new AppError(404, 'NOT_FOUND', 'API token not found');
      }
      return { deleted: true, revoked: true };
    }

    const revoked = await this.revokeToken(tokenId, userId);
    return {
      deleted: false,
      revoked: true,
      token: revoked,
    };
  }
}

export const apiTokensService = new ApiTokensService();
