import {
  Prisma,
  prisma,
  type ApiRequestLog,
  type Collection,
  type CustomEndpoint,
  type DataRecord,
} from '../../services/prisma.service';
import { AppError } from '../../utils/errors';
import type { CreateEndpointInput, UpdateEndpointInput } from './endpoints.schemas';

export type EndpointWithRelations = CustomEndpoint & {
  collection: Pick<Collection, 'id' | 'name' | 'fields'>;
  tokens: Array<{ id: string; revokedAt: Date | null; expiresAt: Date | null }>;
  _count: {
    tokens: number;
    requestLogs: number;
  };
};

export type RequestLogWithTokenSummary = ApiRequestLog & {
  token: {
    id: string;
    name: string;
    prefix: string;
  } | null;
};

const endpointInclude = {
  collection: {
    select: {
      id: true,
      name: true,
      fields: true,
    },
  },
  tokens: {
    select: {
      id: true,
      revokedAt: true,
      expiresAt: true,
    },
  },
  _count: {
    select: {
      tokens: true,
      requestLogs: true,
    },
  },
} satisfies Prisma.CustomEndpointInclude;

function isUniqueConstraintError(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
  );
}

export class EndpointsRepository {
  /**
   * Lists custom endpoints strictly scoped to `userId`.
   */
  async listByUserId(
    userId: string,
    collectionId?: string,
  ): Promise<EndpointWithRelations[]> {
    return prisma.customEndpoint.findMany({
      where: {
        userId,
        ...(collectionId ? { collectionId } : {}),
      },
      include: endpointInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Fetches a single custom endpoint strictly scoped to `(id, userId)`.
   */
  async findByIdAndUserId(
    id: string,
    userId: string,
  ): Promise<EndpointWithRelations | null> {
    return prisma.customEndpoint.findFirst({
      where: { id, userId },
      include: endpointInclude,
    });
  }

  /**
   * Fetches a collection strictly scoped to `(collectionId, userId)`.
   */
  async findOwnedCollection(
    collectionId: string,
    userId: string,
  ): Promise<Pick<Collection, 'id' | 'name' | 'fields'> | null> {
    return prisma.collection.findFirst({
      where: { id: collectionId, userId },
      select: { id: true, name: true, fields: true },
    });
  }

  async createForUser(
    userId: string,
    input: CreateEndpointInput,
  ): Promise<EndpointWithRelations> {
    try {
      return await prisma.customEndpoint.create({
        data: {
          userId,
          collectionId: input.collectionId,
          name: input.name,
          slug: input.slug,
          method: 'GET',
          selectedFields: input.selectedFields as unknown as Prisma.InputJsonValue,
          allowedFilters: input.allowedFilters as unknown as Prisma.InputJsonValue,
          sort:
            input.sort === undefined || input.sort === null
              ? Prisma.DbNull
              : (input.sort as unknown as Prisma.InputJsonValue),
          isActive: input.isActive,
        },
        include: endpointInclude,
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new AppError(
          409,
          'CONFLICT',
          `You already have an endpoint using slug '${input.slug}'`,
        );
      }
      throw err;
    }
  }

  async updateForUser(
    id: string,
    userId: string,
    input: UpdateEndpointInput,
  ): Promise<EndpointWithRelations> {
    const existing = await this.findByIdAndUserId(id, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Custom endpoint not found');
    }

    const updateData: Prisma.CustomEndpointUpdateInput = {};

    if (input.name !== undefined) {
      updateData.name = input.name;
    }
    if (input.slug !== undefined) {
      updateData.slug = input.slug;
    }
    if (input.selectedFields !== undefined) {
      updateData.selectedFields = input.selectedFields as unknown as Prisma.InputJsonValue;
    }
    if (input.allowedFilters !== undefined) {
      updateData.allowedFilters = input.allowedFilters as unknown as Prisma.InputJsonValue;
    }
    if (input.sort !== undefined) {
      updateData.sort =
        input.sort === null
          ? Prisma.DbNull
          : (input.sort as unknown as Prisma.InputJsonValue);
    }
    if (input.isActive !== undefined) {
      updateData.isActive = input.isActive;
    }

    try {
      return await prisma.customEndpoint.update({
        where: { id: existing.id },
        data: updateData,
        include: endpointInclude,
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new AppError(
          409,
          'CONFLICT',
          `You already have an endpoint using slug '${input.slug ?? existing.slug}'`,
        );
      }
      throw err;
    }
  }

  async deleteForUser(id: string, userId: string): Promise<boolean> {
    const result = await prisma.customEndpoint.deleteMany({
      where: { id, userId },
    });
    return result.count > 0;
  }

  /**
   * Loads collection records strictly owned by `userId` for endpoint response preview.
   */
  async listCollectionRecordsForPreview(
    collectionId: string,
    userId: string,
  ): Promise<DataRecord[]> {
    return prisma.dataRecord.findMany({
      where: {
        collectionId,
        userId,
      },
      orderBy: { createdAt: 'desc' },
      take: 250,
    });
  }

  /**
   * Lists paginated request telemetry logs strictly scoped to `(endpointId, userId)`.
   * Never exposes token hashes or raw credentials.
   */
  async listLogsForEndpoint(params: {
    endpointId: string;
    userId: string;
    page: number;
    limit: number;
    status?: number;
  }): Promise<{ logs: RequestLogWithTokenSummary[]; total: number }> {
    const skip = (params.page - 1) * params.limit;
    const where: Prisma.ApiRequestLogWhereInput = {
      endpointId: params.endpointId,
      userId: params.userId,
      ...(params.status !== undefined ? { status: params.status } : {}),
    };

    const [logs, total] = await Promise.all([
      prisma.apiRequestLog.findMany({
        where,
        include: {
          token: {
            select: {
              id: true,
              name: true,
              prefix: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: params.limit,
      }),
      prisma.apiRequestLog.count({ where }),
    ]);

    return { logs, total };
  }
}

export const endpointsRepository = new EndpointsRepository();
