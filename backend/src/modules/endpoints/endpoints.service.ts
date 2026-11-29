import { AppError } from '../../utils/errors';
import {
  parseCollectionFields,
  type CollectionFieldDefinition,
} from '../../utils/record-validator';
import {
  endpointsRepository,
  type EndpointWithRelations,
} from './endpoints.repository';
import {
  parseAllowedFilters,
  parseEndpointSort,
  parseSelectedFields,
  validateEndpointContractAgainstCollection,
  type AllowedFilterRule,
  type CreateEndpointInput,
  type EndpointLogsQuery,
  type EndpointPreviewQuery,
  type EndpointSortConfig,
  type PreviewDraftEndpointInput,
  type UpdateEndpointInput,
} from './endpoints.schemas';

export interface CustomEndpointDto {
  id: string;
  userId: string;
  collectionId: string;
  collectionName: string;
  collectionFields: CollectionFieldDefinition[];
  name: string;
  slug: string;
  path: string;
  method: 'GET';
  selectedFields: string[];
  allowedFilters: AllowedFilterRule[];
  sort: EndpointSortConfig | null;
  isActive: boolean;
  activeTokensCount: number;
  totalTokensCount: number;
  requestLogsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface EndpointPreviewDto {
  endpoint: {
    id?: string;
    name?: string;
    slug: string;
    method: 'GET';
    path: string;
    isActive: boolean;
    selectedFields: string[];
    allowedFilters: AllowedFilterRule[];
    sort: EndpointSortConfig | null;
  };
  queryExamples: string[];
  sampleCurl: string;
  responsePayload: {
    data: Array<Record<string, unknown>>;
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  };
}

export interface EndpointRequestLogDto {
  id: string;
  endpointId: string;
  status: number;
  latencyMs: number;
  errorCode: string | null;
  token: {
    id: string;
    name: string;
    prefix: string;
  } | null;
  createdAt: Date;
}

function toEndpointDto(row: EndpointWithRelations): CustomEndpointDto {
  const now = Date.now();
  const activeTokensCount = row.tokens.filter(
    (tok) =>
      tok.revokedAt === null &&
      (tok.expiresAt === null || tok.expiresAt.getTime() > now),
  ).length;

  return {
    id: row.id,
    userId: row.userId,
    collectionId: row.collectionId,
    collectionName: row.collection.name,
    collectionFields: parseCollectionFields(row.collection.fields),
    name: row.name,
    slug: row.slug,
    path: `/v1/data/${row.slug}`,
    method: 'GET',
    selectedFields: parseSelectedFields(row.selectedFields),
    allowedFilters: parseAllowedFilters(row.allowedFilters),
    sort: parseEndpointSort(row.sort),
    isActive: row.isActive,
    activeTokensCount,
    totalTokensCount: row._count.tokens,
    requestLogsCount: row._count.requestLogs,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function compareScalarValues(
  left: unknown,
  right: unknown,
  fieldType: CollectionFieldDefinition['type'] | undefined,
  direction: 'asc' | 'desc',
): number {
  const leftNull = left === null || left === undefined;
  const rightNull = right === null || right === undefined;
  if (leftNull && rightNull) return 0;
  if (leftNull) return 1; // Always push nulls last
  if (rightNull) return -1;

  let cmp = 0;
  if (fieldType === 'number' && typeof left === 'number' && typeof right === 'number') {
    cmp = left - right;
  } else if (
    fieldType === 'boolean' &&
    typeof left === 'boolean' &&
    typeof right === 'boolean'
  ) {
    cmp = Number(left) - Number(right);
  } else if (fieldType === 'date') {
    const tLeft = Date.parse(String(left));
    const tRight = Date.parse(String(right));
    cmp = (Number.isNaN(tLeft) ? 0 : tLeft) - (Number.isNaN(tRight) ? 0 : tRight);
  } else {
    cmp = String(left).localeCompare(String(right));
  }

  return direction === 'desc' ? -cmp : cmp;
}

function projectRecordFields(
  rawData: unknown,
  selectedFields: string[],
): Record<string, unknown> {
  const source =
    typeof rawData === 'object' && rawData !== null && !Array.isArray(rawData)
      ? (rawData as Record<string, unknown>)
      : {};

  const projected: Record<string, unknown> = {};
  for (const key of selectedFields) {
    projected[key] = source[key] !== undefined ? source[key] : null;
  }
  return projected;
}

function buildQueryExamples(
  slug: string,
  allowedFilters: AllowedFilterRule[],
  collectionFields: CollectionFieldDefinition[],
): string[] {
  const basePath = `/v1/data/${slug}`;
  if (allowedFilters.length === 0) {
    return [`${basePath}?page=1&limit=20`];
  }

  const fieldTypeMap = new Map(collectionFields.map((f) => [f.key, f.type]));
  const examples: string[] = [];

  for (const rule of allowedFilters.slice(0, 3)) {
    const op = rule.operators[0] ?? 'eq';
    const type = fieldTypeMap.get(rule.field) ?? 'string';
    let sampleVal = 'value';
    if (type === 'boolean') sampleVal = 'true';
    else if (type === 'number') sampleVal = '10';
    else if (type === 'date') sampleVal = '2026-01-01';

    examples.push(`${basePath}?${rule.field}[${op}]=${sampleVal}`);
  }

  return examples;
}

export class EndpointsService {
  async listEndpoints(
    userId: string,
    collectionId?: string,
  ): Promise<CustomEndpointDto[]> {
    const rows = await endpointsRepository.listByUserId(userId, collectionId);
    return rows.map(toEndpointDto);
  }

  async getEndpointById(id: string, userId: string): Promise<CustomEndpointDto> {
    const row = await endpointsRepository.findByIdAndUserId(id, userId);
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Custom endpoint not found');
    }
    return toEndpointDto(row);
  }

  async createEndpoint(
    userId: string,
    input: CreateEndpointInput,
  ): Promise<CustomEndpointDto> {
    const collection = await endpointsRepository.findOwnedCollection(
      input.collectionId,
      userId,
    );
    if (!collection) {
      throw new AppError(404, 'COLLECTION_NOT_FOUND', 'Collection not found');
    }

    const collectionFields = parseCollectionFields(collection.fields);
    validateEndpointContractAgainstCollection({
      collectionFields,
      selectedFields: input.selectedFields,
      allowedFilters: input.allowedFilters,
      sort: input.sort ?? null,
    });

    const created = await endpointsRepository.createForUser(userId, input);
    return toEndpointDto(created);
  }

  async updateEndpoint(
    id: string,
    userId: string,
    input: UpdateEndpointInput,
  ): Promise<CustomEndpointDto> {
    const existing = await endpointsRepository.findByIdAndUserId(id, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Custom endpoint not found');
    }

    const collectionFields = parseCollectionFields(existing.collection.fields);
    validateEndpointContractAgainstCollection({
      collectionFields,
      selectedFields: input.selectedFields,
      allowedFilters: input.allowedFilters,
      sort: input.sort,
    });

    const updated = await endpointsRepository.updateForUser(id, userId, input);
    return toEndpointDto(updated);
  }

  async deleteEndpoint(id: string, userId: string): Promise<void> {
    const deleted = await endpointsRepository.deleteForUser(id, userId);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Custom endpoint not found');
    }
  }

  async previewSavedEndpoint(
    id: string,
    userId: string,
    query: EndpointPreviewQuery,
    baseUrl: string,
  ): Promise<EndpointPreviewDto> {
    const endpoint = await this.getEndpointById(id, userId);
    const records = await endpointsRepository.listCollectionRecordsForPreview(
      endpoint.collectionId,
      userId,
    );

    return this.computePreview({
      endpointId: endpoint.id,
      endpointName: endpoint.name,
      slug: endpoint.slug,
      isActive: endpoint.isActive,
      selectedFields: endpoint.selectedFields,
      allowedFilters: endpoint.allowedFilters,
      sort: endpoint.sort,
      collectionFields: endpoint.collectionFields,
      recordsData: records.map((r) => r.data),
      page: query.page,
      limit: query.limit,
      baseUrl,
    });
  }

  async previewDraftEndpoint(
    userId: string,
    input: PreviewDraftEndpointInput,
    baseUrl: string,
  ): Promise<EndpointPreviewDto> {
    const collection = await endpointsRepository.findOwnedCollection(
      input.collectionId,
      userId,
    );
    if (!collection) {
      throw new AppError(404, 'COLLECTION_NOT_FOUND', 'Collection not found');
    }

    const collectionFields = parseCollectionFields(collection.fields);
    validateEndpointContractAgainstCollection({
      collectionFields,
      selectedFields: input.selectedFields,
      allowedFilters: input.allowedFilters,
      sort: input.sort ?? null,
    });

    const records = await endpointsRepository.listCollectionRecordsForPreview(
      collection.id,
      userId,
    );

    return this.computePreview({
      slug: input.slug,
      isActive: true,
      selectedFields: input.selectedFields,
      allowedFilters: input.allowedFilters,
      sort: input.sort ?? null,
      collectionFields,
      recordsData: records.map((r) => r.data),
      page: 1,
      limit: input.limit,
      baseUrl,
    });
  }

  private computePreview(params: {
    endpointId?: string;
    endpointName?: string;
    slug: string;
    isActive: boolean;
    selectedFields: string[];
    allowedFilters: AllowedFilterRule[];
    sort: EndpointSortConfig | null;
    collectionFields: CollectionFieldDefinition[];
    recordsData: unknown[];
    page: number;
    limit: number;
    baseUrl: string;
  }): EndpointPreviewDto {
    const fieldTypeMap = new Map(
      params.collectionFields.map((f) => [f.key, f.type]),
    );

    const working = [...params.recordsData];
    if (params.sort) {
      const sortField = params.sort.field;
      const sortDir = params.sort.direction;
      const sortType = fieldTypeMap.get(sortField);

      working.sort((a, b) => {
        const objA =
          typeof a === 'object' && a !== null ? (a as Record<string, unknown>) : {};
        const objB =
          typeof b === 'object' && b !== null ? (b as Record<string, unknown>) : {};
        return compareScalarValues(objA[sortField], objB[sortField], sortType, sortDir);
      });
    }

    const total = working.length;
    const totalPages = Math.max(1, Math.ceil(total / params.limit));
    const offset = (params.page - 1) * params.limit;
    const slice = working.slice(offset, offset + params.limit);
    const projectedRows = slice.map((item) =>
      projectRecordFields(item, params.selectedFields),
    );

    const path = `/v1/data/${params.slug}`;
    const cleanBase = params.baseUrl.replace(/\/+$/, '');
    const sampleCurl = `curl -s "${cleanBase}${path}" \\\n  -H "Authorization: Bearer hapi_<prefix>_<secret>"`;

    return {
      endpoint: {
        ...(params.endpointId ? { id: params.endpointId } : {}),
        ...(params.endpointName ? { name: params.endpointName } : {}),
        slug: params.slug,
        method: 'GET',
        path,
        isActive: params.isActive,
        selectedFields: params.selectedFields,
        allowedFilters: params.allowedFilters,
        sort: params.sort,
      },
      queryExamples: buildQueryExamples(
        params.slug,
        params.allowedFilters,
        params.collectionFields,
      ),
      sampleCurl,
      responsePayload: {
        data: projectedRows,
        meta: {
          total,
          page: params.page,
          limit: params.limit,
          totalPages,
        },
      },
    };
  }

  async listEndpointLogs(
    id: string,
    userId: string,
    query: EndpointLogsQuery,
  ): Promise<{
    data: EndpointRequestLogDto[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    // Ensure endpoint exists and belongs strictly to `userId`
    await this.getEndpointById(id, userId);

    const { logs, total } = await endpointsRepository.listLogsForEndpoint({
      endpointId: id,
      userId,
      page: query.page,
      limit: query.limit,
      status: query.status,
    });

    return {
      data: logs.map((log) => ({
        id: log.id,
        endpointId: log.endpointId,
        status: log.status,
        latencyMs: log.latencyMs,
        errorCode: log.errorCode,
        token: log.token
          ? {
              id: log.token.id,
              name: log.token.name,
              prefix: log.token.prefix,
            }
          : null,
        createdAt: log.createdAt,
      })),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }
}

export const endpointsService = new EndpointsService();
