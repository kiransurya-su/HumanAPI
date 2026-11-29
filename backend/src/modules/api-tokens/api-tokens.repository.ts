import {
  prisma,
  type ApiToken,
  type Collection,
  type CustomEndpoint,
} from '../../services/prisma.service';

export type ApiTokenWithEndpointSummary = ApiToken & {
  endpoint: Pick<CustomEndpoint, 'id' | 'name' | 'slug' | 'isActive'>;
};

export type ApiTokenForPlaneBAuth = ApiToken & {
  endpoint: CustomEndpoint & {
    collection: Pick<Collection, 'id' | 'name' | 'fields'> | null;
  };
};

const endpointSummarySelect = {
  id: true,
  name: true,
  slug: true,
  isActive: true,
} as const;

export class ApiTokensRepository {
  async findOwnedEndpoint(
    endpointId: string,
    userId: string,
  ): Promise<Pick<CustomEndpoint, 'id' | 'name' | 'slug' | 'isActive'> | null> {
    return prisma.customEndpoint.findFirst({
      where: { id: endpointId, userId },
      select: endpointSummarySelect,
    });
  }

  async listByEndpointAndUser(
    endpointId: string,
    userId: string,
  ): Promise<ApiTokenWithEndpointSummary[]> {
    return prisma.apiToken.findMany({
      where: { endpointId, userId },
      include: { endpoint: { select: endpointSummarySelect } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listAllByUser(userId: string): Promise<ApiTokenWithEndpointSummary[]> {
    return prisma.apiToken.findMany({
      where: { userId },
      include: { endpoint: { select: endpointSummarySelect } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByIdAndUser(
    tokenId: string,
    userId: string,
  ): Promise<ApiTokenWithEndpointSummary | null> {
    return prisma.apiToken.findFirst({
      where: { id: tokenId, userId },
      include: { endpoint: { select: endpointSummarySelect } },
    });
  }

  async createTokenRecord(params: {
    userId: string;
    endpointId: string;
    name: string;
    prefix: string;
    tokenHash: string;
    expiresAt: Date | null;
  }): Promise<ApiTokenWithEndpointSummary> {
    return prisma.apiToken.create({
      data: {
        userId: params.userId,
        endpointId: params.endpointId,
        name: params.name,
        prefix: params.prefix,
        tokenHash: params.tokenHash,
        expiresAt: params.expiresAt,
      },
      include: { endpoint: { select: endpointSummarySelect } },
    });
  }

  async revokeTokenForUser(
    tokenId: string,
    userId: string,
  ): Promise<ApiTokenWithEndpointSummary | null> {
    const existing = await this.findByIdAndUser(tokenId, userId);
    if (!existing) {
      return null;
    }

    if (existing.revokedAt !== null) {
      return existing;
    }

    return prisma.apiToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
      include: { endpoint: { select: endpointSummarySelect } },
    });
  }

  /**
   * Atomically revokes an existing token (so leaked copies trigger `REVOKED_TOKEN`)
   * and creates a replacement token carrying the same scope and name.
   */
  async rotateTokenInTransaction(params: {
    oldTokenId: string;
    userId: string;
    endpointId: string;
    name: string;
    expiresAt: Date | null;
    newPrefix: string;
    newTokenHash: string;
  }): Promise<ApiTokenWithEndpointSummary> {
    return prisma.$transaction(async (tx) => {
      await tx.apiToken.update({
        where: { id: params.oldTokenId },
        data: { revokedAt: new Date() },
      });

      return tx.apiToken.create({
        data: {
          userId: params.userId,
          endpointId: params.endpointId,
          name: params.name,
          prefix: params.newPrefix,
          tokenHash: params.newTokenHash,
          expiresAt: params.expiresAt,
        },
        include: { endpoint: { select: endpointSummarySelect } },
      });
    });
  }

  async hardDeleteForUser(tokenId: string, userId: string): Promise<boolean> {
    const res = await prisma.apiToken.deleteMany({
      where: { id: tokenId, userId },
    });
    return res.count > 0;
  }

  /**
   * Plane B lookup by SHA-256 hash (indexed `@unique` lookup).
   */
  async findByTokenHashForExecution(
    tokenHash: string,
  ): Promise<ApiTokenForPlaneBAuth | null> {
    return prisma.apiToken.findUnique({
      where: { tokenHash },
      include: {
        endpoint: {
          include: {
            collection: {
              select: {
                id: true,
                name: true,
                fields: true,
              },
            },
          },
        },
      },
    });
  }

  async touchLastUsedAt(tokenId: string): Promise<void> {
    await prisma.apiToken.updateMany({
      where: { id: tokenId },
      data: { lastUsedAt: new Date() },
    });
  }
}

export const apiTokensRepository = new ApiTokensRepository();
