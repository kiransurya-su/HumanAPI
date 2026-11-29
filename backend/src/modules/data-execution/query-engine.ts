import { Prisma, prisma } from '../../services/prisma.service';
import { AppError } from '../../utils/errors';
import type {
  CollectionFieldDefinition,
  CollectionFieldType,
} from '../../utils/record-validator';
import {
  FILTER_OPERATORS,
  type AllowedFilterRule,
  type EndpointSortConfig,
  type FilterOperator,
  type SortDirection,
} from '../endpoints/endpoints.schemas';

const RESERVED_QUERY_KEYS = new Set(['page', 'limit', 'sort', 'order', 'fields']);
const FORBIDDEN_PROTOTYPE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_FIELD_KEY_REGEX = /^[a-zA-Z][a-zA-Z0-9_]{0,62}$/;
const STRICT_NUMBER_REGEX = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;
const STRICT_ISO_DATE_REGEX =
  /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export interface ValidatedFilterPredicate {
  field: string;
  fieldType: CollectionFieldType;
  operator: FilterOperator;
  typedValue: string | number | boolean | Record<string, unknown> | unknown[];
  rawStringValue: string;
}

export interface ValidatedPublicQueryPlan {
  page: number;
  limit: number;
  projectedFields: string[];
  sort: EndpointSortConfig | null;
  filters: ValidatedFilterPredicate[];
}

export interface PublicEndpointContract {
  userId: string;
  collectionId: string;
  selectedFields: string[];
  allowedFilters: AllowedFilterRule[];
  defaultSort: EndpointSortConfig | null;
  collectionFields: CollectionFieldDefinition[];
}

function parseStrictPositiveInt(
  raw: unknown,
  paramName: string,
  defaultVal: number,
  maxVal: number,
): number {
  if (raw === undefined || raw === '') {
    return defaultVal;
  }
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Query parameter '${paramName}' must be a positive integer`,
    );
  }
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maxVal) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Query parameter '${paramName}' must be between 1 and ${maxVal}`,
    );
  }
  return parsed;
}

function coerceAndValidateFilterValue(
  field: string,
  fieldType: CollectionFieldType,
  operator: FilterOperator,
  rawVal: unknown,
): { typedValue: ValidatedFilterPredicate['typedValue']; rawStringValue: string } {
  if (typeof rawVal !== 'string') {
    throw new AppError(
      400,
      'INVALID_FILTER',
      `Filter '${field}[${operator}]' must be a single scalar value`,
    );
  }

  if (rawVal.length > 500) {
    throw new AppError(
      400,
      'INVALID_FILTER',
      `Filter value for '${field}' exceeds maximum length of 500 characters`,
    );
  }

  switch (fieldType) {
    case 'number': {
      const trimmed = rawVal.trim();
      if (!STRICT_NUMBER_REGEX.test(trimmed)) {
        throw new AppError(
          400,
          'INVALID_FILTER',
          `Filter '${field}[${operator}]' requires a valid numeric value`,
        );
      }
      const num = Number(trimmed);
      if (!Number.isFinite(num)) {
        throw new AppError(
          400,
          'INVALID_FILTER',
          `Filter '${field}[${operator}]' requires a finite number`,
        );
      }
      return { typedValue: num, rawStringValue: trimmed };
    }
    case 'boolean': {
      const lower = rawVal.trim().toLowerCase();
      if (lower !== 'true' && lower !== 'false') {
        throw new AppError(
          400,
          'INVALID_FILTER',
          `Filter '${field}[${operator}]' requires 'true' or 'false'`,
        );
      }
      return { typedValue: lower === 'true', rawStringValue: lower };
    }
    case 'date': {
      const trimmed = rawVal.trim();
      if (!STRICT_ISO_DATE_REGEX.test(trimmed) || Number.isNaN(Date.parse(trimmed))) {
        throw new AppError(
          400,
          'INVALID_FILTER',
          `Filter '${field}[${operator}]' requires a valid ISO-8601 date or timestamp`,
        );
      }
      return { typedValue: trimmed, rawStringValue: trimmed };
    }
    case 'json': {
      const trimmed = rawVal.trim();
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (typeof parsed === 'object' && parsed !== null) {
          return {
            typedValue: parsed as Record<string, unknown> | unknown[],
            rawStringValue: JSON.stringify(parsed),
          };
        }
      } catch {
        // Fall through to string containment check on serialized JSON
      }
      return { typedValue: rawVal, rawStringValue: rawVal };
    }
    case 'string': {
      return { typedValue: rawVal, rawStringValue: rawVal };
    }
  }
}

function escapePostgresLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/**
 * Validates incoming Express `req.query` strictly against the endpoint's whitelisted contract.
 * Blocks unauthorized field projections, unwhitelisted filters/operators, prototype pollution,
 * and SQL/JSON injection payloads BEFORE touching PostgreSQL.
 */
export function parseAndValidatePublicQuery(
  rawQuery: Record<string, unknown>,
  contract: PublicEndpointContract,
): ValidatedPublicQueryPlan {
  const page = parseStrictPositiveInt(rawQuery['page'], 'page', 1, 10_000);
  const limit = parseStrictPositiveInt(rawQuery['limit'], 'limit', 20, 100);

  const selectedSet = new Set(contract.selectedFields);
  const collectionFieldMap = new Map<string, CollectionFieldDefinition>(
    contract.collectionFields.map((f) => [f.key, f]),
  );
  const allowedFilterMap = new Map<string, Set<FilterOperator>>(
    contract.allowedFilters.map((r) => [r.field, new Set(r.operators)]),
  );

  // 1. Field projection (`?fields=title,author` subset of endpoint.selectedFields)
  let projectedFields = [...contract.selectedFields];
  if (rawQuery['fields'] !== undefined) {
    if (typeof rawQuery['fields'] !== 'string' || rawQuery['fields'].trim() === '') {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        "Query parameter 'fields' must be a non-empty comma-separated list",
      );
    }

    const requested = rawQuery['fields']
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (requested.length === 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        "Query parameter 'fields' must specify at least one field",
      );
    }

    for (const fieldKey of requested) {
      if (!SAFE_FIELD_KEY_REGEX.test(fieldKey) || !selectedSet.has(fieldKey)) {
        throw new AppError(
          403,
          'UNAUTHORIZED_FIELD',
          `Field '${fieldKey}' is not exposed by this endpoint`,
        );
      }
    }

    projectedFields = Array.from(new Set(requested));
  }

  // 2. Sort (`?sort=rating:desc` | `?sort=-rating` | `?sort=rating&order=asc`)
  let resolvedSort: EndpointSortConfig | null = contract.defaultSort;
  if (rawQuery['sort'] !== undefined) {
    if (typeof rawQuery['sort'] !== 'string' || rawQuery['sort'].trim() === '') {
      throw new AppError(400, 'INVALID_FILTER', 'Invalid sort parameter');
    }

    let rawSortField = rawQuery['sort'].trim();
    let direction: SortDirection = 'asc';

    if (rawSortField.startsWith('-')) {
      direction = 'desc';
      rawSortField = rawSortField.slice(1);
    } else if (rawSortField.includes(':')) {
      const parts = rawSortField.split(':');
      if (parts.length !== 2 || (parts[1] !== 'asc' && parts[1] !== 'desc')) {
        throw new AppError(
          400,
          'INVALID_FILTER',
          "Sort format must be 'field', '-field', 'field:asc', or 'field:desc'",
        );
      }
      rawSortField = parts[0]!;
      direction = parts[1];
    } else if (rawQuery['order'] !== undefined) {
      if (rawQuery['order'] !== 'asc' && rawQuery['order'] !== 'desc') {
        throw new AppError(
          400,
          'INVALID_FILTER',
          "Query parameter 'order' must be 'asc' or 'desc'",
        );
      }
      direction = rawQuery['order'];
    }

    if (!SAFE_FIELD_KEY_REGEX.test(rawSortField) || !selectedSet.has(rawSortField)) {
      throw new AppError(
        403,
        'UNAUTHORIZED_FIELD',
        `Sorting by unexposed field '${rawSortField}' is not allowed`,
      );
    }

    const colField = collectionFieldMap.get(rawSortField);
    if (!colField || colField.type === 'json') {
      throw new AppError(
        400,
        'INVALID_FILTER',
        `Field '${rawSortField}' cannot be used for sorting`,
      );
    }

    resolvedSort = { field: rawSortField, direction };
  }

  // 3. Filters (`?field[op]=val` or shorthand `?field=val` -> `eq`)
  const filters: ValidatedFilterPredicate[] = [];

  for (const [rawKey, rawParamVal] of Object.entries(rawQuery)) {
    if (RESERVED_QUERY_KEYS.has(rawKey)) {
      continue;
    }

    if (
      FORBIDDEN_PROTOTYPE_KEYS.has(rawKey) ||
      !SAFE_FIELD_KEY_REGEX.test(rawKey)
    ) {
      throw new AppError(
        400,
        'INVALID_FILTER',
        `Invalid filter parameter '${rawKey}'`,
      );
    }

    const permittedOps = allowedFilterMap.get(rawKey);
    if (!permittedOps) {
      // Distinguish private collection fields (`UNAUTHORIZED_FIELD`) from unwhitelisted filters (`INVALID_FILTER`)
      if (collectionFieldMap.has(rawKey) && !selectedSet.has(rawKey)) {
        throw new AppError(
          403,
          'UNAUTHORIZED_FIELD',
          `Field '${rawKey}' is private and cannot be queried on this endpoint`,
        );
      }
      throw new AppError(
        400,
        'INVALID_FILTER',
        `Filtering on field '${rawKey}' is not allowed on this endpoint`,
      );
    }

    const fieldDef = collectionFieldMap.get(rawKey);
    if (!fieldDef) {
      throw new AppError(
        400,
        'INVALID_FILTER',
        `Field '${rawKey}' does not exist in collection schema`,
      );
    }

    if (typeof rawParamVal === 'string') {
      if (!permittedOps.has('eq')) {
        throw new AppError(
          400,
          'INVALID_FILTER',
          `Operator 'eq' is not allowed on field '${rawKey}'`,
        );
      }
      const coerced = coerceAndValidateFilterValue(
        rawKey,
        fieldDef.type,
        'eq',
        rawParamVal,
      );
      filters.push({
        field: rawKey,
        fieldType: fieldDef.type,
        operator: 'eq',
        ...coerced,
      });
      continue;
    }

    if (
      typeof rawParamVal === 'object' &&
      rawParamVal !== null &&
      !Array.isArray(rawParamVal)
    ) {
      const opEntries = Object.entries(rawParamVal as Record<string, unknown>);
      if (opEntries.length === 0) {
        throw new AppError(400, 'INVALID_FILTER', `Empty filter on '${rawKey}'`);
      }

      for (const [opKey, opVal] of opEntries) {
        if (
          FORBIDDEN_PROTOTYPE_KEYS.has(opKey) ||
          !(FILTER_OPERATORS as readonly string[]).includes(opKey)
        ) {
          throw new AppError(
            400,
            'INVALID_FILTER',
            `Unsupported filter operator '${opKey}' on field '${rawKey}'`,
          );
        }

        const typedOp = opKey as FilterOperator;
        if (!permittedOps.has(typedOp)) {
          throw new AppError(
            400,
            'INVALID_FILTER',
            `Operator '${typedOp}' is not allowed on field '${rawKey}'`,
          );
        }

        const coerced = coerceAndValidateFilterValue(
          rawKey,
          fieldDef.type,
          typedOp,
          opVal,
        );
        filters.push({
          field: rawKey,
          fieldType: fieldDef.type,
          operator: typedOp,
          ...coerced,
        });
      }
      continue;
    }

    throw new AppError(
      400,
      'INVALID_FILTER',
      `Malformed filter value for field '${rawKey}'`,
    );
  }

  return {
    page,
    limit,
    projectedFields,
    sort: resolvedSort,
    filters,
  };
}

/**
 * Translates a single validated predicate into a 100% parameterized `Prisma.Sql` fragment.
 * Zero dynamic SQL identifiers or raw strings are ever interpolated — even JSONB keys are
 * passed as `$n` bind parameters (`data -> $n`, `data ->> $n`, `data @> $n::jsonb`).
 */
function buildFilterSqlPredicate(pred: ValidatedFilterPredicate): Prisma.Sql {
  const { field, fieldType, operator, typedValue, rawStringValue } = pred;

  if (operator === 'eq') {
    if (fieldType === 'string' || fieldType === 'number' || fieldType === 'boolean') {
      const jsonContainment = JSON.stringify({ [field]: typedValue });
      return Prisma.sql`data @> ${jsonContainment}::jsonb`;
    }
    if (fieldType === 'date') {
      return Prisma.sql`CASE WHEN (data ? ${field}) THEN (data ->> ${field})::timestamptz = ${rawStringValue}::timestamptz ELSE FALSE END`;
    }
    if (typeof typedValue === 'object' && typedValue !== null) {
      return Prisma.sql`(data -> ${field}) = ${rawStringValue}::jsonb`;
    }
    return Prisma.sql`(data ->> ${field}) = ${rawStringValue}`;
  }

  if (operator === 'neq') {
    if (fieldType === 'string' || fieldType === 'number' || fieldType === 'boolean') {
      const jsonContainment = JSON.stringify({ [field]: typedValue });
      return Prisma.sql`NOT (data @> ${jsonContainment}::jsonb)`;
    }
    if (fieldType === 'date') {
      return Prisma.sql`CASE WHEN (data ? ${field}) AND (data -> ${field}) <> 'null'::jsonb THEN (data ->> ${field})::timestamptz <> ${rawStringValue}::timestamptz ELSE TRUE END`;
    }
    return Prisma.sql`((data ->> ${field}) IS DISTINCT FROM ${rawStringValue})`;
  }

  if (operator === 'contains') {
    if (fieldType === 'json' && typeof typedValue === 'object' && typedValue !== null) {
      return Prisma.sql`(data -> ${field}) @> ${rawStringValue}::jsonb`;
    }
    const likePattern = `%${escapePostgresLikePattern(rawStringValue)}%`;
    return Prisma.sql`(data ->> ${field}) ILIKE ${likePattern} ESCAPE '\\'`;
  }

  // Numeric & ISO-8601 date range comparisons (`gt`, `gte`, `lt`, `lte`)
  if (fieldType === 'number' && typeof typedValue === 'number') {
    switch (operator) {
      case 'gt':
        return Prisma.sql`CASE WHEN jsonb_typeof(data -> ${field}) = 'number' THEN (data ->> ${field})::numeric > ${typedValue} ELSE FALSE END`;
      case 'gte':
        return Prisma.sql`CASE WHEN jsonb_typeof(data -> ${field}) = 'number' THEN (data ->> ${field})::numeric >= ${typedValue} ELSE FALSE END`;
      case 'lt':
        return Prisma.sql`CASE WHEN jsonb_typeof(data -> ${field}) = 'number' THEN (data ->> ${field})::numeric < ${typedValue} ELSE FALSE END`;
      case 'lte':
        return Prisma.sql`CASE WHEN jsonb_typeof(data -> ${field}) = 'number' THEN (data ->> ${field})::numeric <= ${typedValue} ELSE FALSE END`;
    }
  }

  if (fieldType === 'date') {
    switch (operator) {
      case 'gt':
        return Prisma.sql`CASE WHEN (data ? ${field}) AND jsonb_typeof(data -> ${field}) = 'string' THEN (data ->> ${field})::timestamptz > ${rawStringValue}::timestamptz ELSE FALSE END`;
      case 'gte':
        return Prisma.sql`CASE WHEN (data ? ${field}) AND jsonb_typeof(data -> ${field}) = 'string' THEN (data ->> ${field})::timestamptz >= ${rawStringValue}::timestamptz ELSE FALSE END`;
      case 'lt':
        return Prisma.sql`CASE WHEN (data ? ${field}) AND jsonb_typeof(data -> ${field}) = 'string' THEN (data ->> ${field})::timestamptz < ${rawStringValue}::timestamptz ELSE FALSE END`;
      case 'lte':
        return Prisma.sql`CASE WHEN (data ? ${field}) AND jsonb_typeof(data -> ${field}) = 'string' THEN (data ->> ${field})::timestamptz <= ${rawStringValue}::timestamptz ELSE FALSE END`;
    }
  }

  throw new AppError(
    400,
    'INVALID_FILTER',
    `Operator '${operator}' is not supported on field '${field}'`,
  );
}

function buildOrderBySql(
  sort: EndpointSortConfig | null,
  collectionFields: CollectionFieldDefinition[],
): Prisma.Sql {
  if (!sort) {
    return Prisma.sql`ORDER BY created_at DESC, id DESC`;
  }

  const fieldDef = collectionFields.find((f) => f.key === sort.field);
  const fieldKey = sort.field;

  if (fieldDef?.type === 'number') {
    return sort.direction === 'asc'
      ? Prisma.sql`ORDER BY (CASE WHEN jsonb_typeof(data -> ${fieldKey}) = 'number' THEN (data ->> ${fieldKey})::numeric END) ASC NULLS LAST, created_at DESC`
      : Prisma.sql`ORDER BY (CASE WHEN jsonb_typeof(data -> ${fieldKey}) = 'number' THEN (data ->> ${fieldKey})::numeric END) DESC NULLS LAST, created_at DESC`;
  }

  if (fieldDef?.type === 'date') {
    return sort.direction === 'asc'
      ? Prisma.sql`ORDER BY (CASE WHEN jsonb_typeof(data -> ${fieldKey}) = 'string' THEN (data ->> ${fieldKey})::timestamptz END) ASC NULLS LAST, created_at DESC`
      : Prisma.sql`ORDER BY (CASE WHEN jsonb_typeof(data -> ${fieldKey}) = 'string' THEN (data ->> ${fieldKey})::timestamptz END) DESC NULLS LAST, created_at DESC`;
  }

  if (fieldDef?.type === 'boolean') {
    return sort.direction === 'asc'
      ? Prisma.sql`ORDER BY (CASE WHEN jsonb_typeof(data -> ${fieldKey}) = 'boolean' THEN (data ->> ${fieldKey})::boolean END) ASC NULLS LAST, created_at DESC`
      : Prisma.sql`ORDER BY (CASE WHEN jsonb_typeof(data -> ${fieldKey}) = 'boolean' THEN (data ->> ${fieldKey})::boolean END) DESC NULLS LAST, created_at DESC`;
  }

  return sort.direction === 'asc'
    ? Prisma.sql`ORDER BY (data ->> ${fieldKey}) ASC NULLS LAST, created_at DESC`
    : Prisma.sql`ORDER BY (data ->> ${fieldKey}) DESC NULLS LAST, created_at DESC`;
}

export function projectWhitelistedRecord(
  rawData: unknown,
  projectedFields: string[],
): Record<string, unknown> {
  const source =
    typeof rawData === 'object' && rawData !== null && !Array.isArray(rawData)
      ? (rawData as Record<string, unknown>)
      : {};

  const out: Record<string, unknown> = {};
  for (const key of projectedFields) {
    out[key] = source[key] !== undefined ? source[key] : null;
  }
  return out;
}

export async function executeParameterizedJsonbQuery(
  contract: PublicEndpointContract,
  plan: ValidatedPublicQueryPlan,
): Promise<{
  data: Array<Record<string, unknown>>;
  meta: { total: number; page: number; limit: number; totalPages: number };
}> {
  const whereClauses: Prisma.Sql[] = [
    Prisma.sql`user_id = ${contract.userId}::uuid`,
    Prisma.sql`collection_id = ${contract.collectionId}::uuid`,
    ...plan.filters.map(buildFilterSqlPredicate),
  ];

  const whereSql = Prisma.sql`WHERE ${Prisma.join(whereClauses, ' AND ')}`;
  const orderBySql = buildOrderBySql(plan.sort, contract.collectionFields);
  const offset = (plan.page - 1) * plan.limit;

  const [rows, countRows] = await Promise.all([
    prisma.$queryRaw<Array<{ id: string; data: unknown }>>(Prisma.sql`
      SELECT id, data
      FROM data_records
      ${whereSql}
      ${orderBySql}
      LIMIT ${plan.limit}
      OFFSET ${offset}
    `),
    prisma.$queryRaw<Array<{ total: number }>>(Prisma.sql`
      SELECT COUNT(*)::int AS total
      FROM data_records
      ${whereSql}
    `),
  ]);

  const total = countRows[0]?.total ?? 0;
  const projectedData = rows.map((row) =>
    projectWhitelistedRecord(row.data, plan.projectedFields),
  );

  return {
    data: projectedData,
    meta: {
      total,
      page: plan.page,
      limit: plan.limit,
      totalPages: Math.max(1, Math.ceil(total / plan.limit)),
    },
  };
}
