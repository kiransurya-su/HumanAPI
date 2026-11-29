import { z } from 'zod';
import type { CollectionFieldDefinition, CollectionFieldType } from '../../utils/record-validator';
import { AppError } from '../../utils/errors';

export const FILTER_OPERATORS = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'contains',
] as const;

export type FilterOperator = (typeof FILTER_OPERATORS)[number];

export const OPERATORS_BY_FIELD_TYPE: Record<CollectionFieldType, readonly FilterOperator[]> = {
  string: ['eq', 'neq', 'contains'],
  number: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'],
  boolean: ['eq', 'neq'],
  date: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'],
  json: ['eq', 'neq', 'contains'],
};

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SAFE_FIELD_KEY_REGEX = /^[a-zA-Z][a-zA-Z0-9_]{0,62}$/;

export interface AllowedFilterRule {
  field: string;
  operators: FilterOperator[];
}

export interface EndpointSortConfig {
  field: string;
  direction: SortDirection;
}

export const allowedFilterRuleSchema = z.object({
  field: z
    .string()
    .trim()
    .regex(SAFE_FIELD_KEY_REGEX, 'Filter field must be a valid field identifier'),
  operators: z
    .array(z.enum(FILTER_OPERATORS))
    .min(1, 'At least one operator is required per filter rule')
    .max(FILTER_OPERATORS.length)
    .transform((ops) => Array.from(new Set(ops))),
});

export const endpointSortSchema = z.object({
  field: z
    .string()
    .trim()
    .regex(SAFE_FIELD_KEY_REGEX, 'Sort field must be a valid field identifier'),
  direction: z.enum(SORT_DIRECTIONS).default('asc'),
});

const uniqueSelectedFieldsSchema = z
  .array(
    z
      .string()
      .trim()
      .regex(SAFE_FIELD_KEY_REGEX, 'Selected field must be a valid field identifier'),
  )
  .min(1, 'Select at least one field to expose')
  .max(64, 'Cannot expose more than 64 fields')
  .superRefine((fields, ctx) => {
    const seen = new Set<string>();
    fields.forEach((field, index) => {
      if (seen.has(field)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index],
          message: `Duplicate selected field '${field}'`,
        });
      }
      seen.add(field);
    });
  });

const uniqueAllowedFiltersSchema = z
  .array(allowedFilterRuleSchema)
  .max(64)
  .default([])
  .superRefine((rules, ctx) => {
    const seen = new Set<string>();
    rules.forEach((rule, index) => {
      if (seen.has(rule.field)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, 'field'],
          message: `Duplicate filter configuration for field '${rule.field}'`,
        });
      }
      seen.add(rule.field);
    });
  });

export const endpointSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Endpoint slug must be at least 2 characters')
  .max(64, 'Endpoint slug cannot exceed 64 characters')
  .regex(
    SLUG_REGEX,
    'Slug must contain only lowercase letters, numbers, and single hyphens (e.g. reading-list)',
  );

export const endpointIdParamsSchema = z.object({
  id: z.string().uuid('Endpoint ID must be a valid UUID'),
});

export const listEndpointsQuerySchema = z.object({
  collectionId: z.string().uuid('collectionId must be a valid UUID').optional(),
});

export const createEndpointSchema = z.object({
  collectionId: z.string().uuid('collectionId must be a valid UUID'),
  name: z
    .string()
    .trim()
    .min(1, 'Endpoint name is required')
    .max(80, 'Endpoint name cannot exceed 80 characters'),
  slug: endpointSlugSchema,
  method: z.literal('GET').default('GET'),
  selectedFields: uniqueSelectedFieldsSchema,
  allowedFilters: uniqueAllowedFiltersSchema,
  sort: endpointSortSchema.nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateEndpointSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Endpoint name cannot be empty')
      .max(80, 'Endpoint name cannot exceed 80 characters')
      .optional(),
    slug: endpointSlugSchema.optional(),
    selectedFields: uniqueSelectedFieldsSchema.optional(),
    allowedFilters: uniqueAllowedFiltersSchema.optional(),
    sort: endpointSortSchema.nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (val) =>
      val.name !== undefined ||
      val.slug !== undefined ||
      val.selectedFields !== undefined ||
      val.allowedFilters !== undefined ||
      val.sort !== undefined ||
      val.isActive !== undefined,
    { message: 'Provide at least one endpoint property to update' },
  );

export const previewDraftEndpointSchema = z.object({
  collectionId: z.string().uuid('collectionId must be a valid UUID'),
  slug: endpointSlugSchema.optional().default('preview-endpoint'),
  selectedFields: uniqueSelectedFieldsSchema,
  allowedFilters: uniqueAllowedFiltersSchema.optional().default([]),
  sort: endpointSortSchema.nullable().optional(),
  limit: z.coerce.number().int().min(1).max(25).default(5),
});

export const endpointPreviewQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(25).default(5),
});

export const endpointLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.coerce.number().int().min(100).max(599).optional(),
});

export type CreateEndpointInput = z.infer<typeof createEndpointSchema>;
export type UpdateEndpointInput = z.infer<typeof updateEndpointSchema>;
export type PreviewDraftEndpointInput = z.infer<typeof previewDraftEndpointSchema>;
export type EndpointPreviewQuery = z.infer<typeof endpointPreviewQuerySchema>;
export type EndpointLogsQuery = z.infer<typeof endpointLogsQuerySchema>;
export type ListEndpointsQuery = z.infer<typeof listEndpointsQuerySchema>;

/**
 * Strictly validates `selectedFields`, `allowedFilters`, and `sort` against a Collection's
 * declared schema fields and operator type compatibility rules.
 */
export function validateEndpointContractAgainstCollection(params: {
  collectionFields: CollectionFieldDefinition[];
  selectedFields?: string[];
  allowedFilters?: AllowedFilterRule[];
  sort?: EndpointSortConfig | null;
}): void {
  const fieldMap = new Map<string, CollectionFieldDefinition>(
    params.collectionFields.map((f) => [f.key, f]),
  );

  if (params.selectedFields !== undefined) {
    for (const fieldKey of params.selectedFields) {
      if (!fieldMap.has(fieldKey)) {
        throw new AppError(
          400,
          'UNAUTHORIZED_FIELD',
          `Selected field '${fieldKey}' does not exist on the target collection schema`,
          [{ path: 'selectedFields', message: `Unknown collection field '${fieldKey}'` }],
        );
      }
    }
  }

  if (params.allowedFilters !== undefined) {
    for (const rule of params.allowedFilters) {
      const targetField = fieldMap.get(rule.field);
      if (!targetField) {
        throw new AppError(
          400,
          'UNAUTHORIZED_FIELD',
          `Filter field '${rule.field}' does not exist on the target collection schema`,
          [{ path: 'allowedFilters', message: `Unknown collection field '${rule.field}'` }],
        );
      }

      const permittedOps = OPERATORS_BY_FIELD_TYPE[targetField.type];
      for (const op of rule.operators) {
        if (!permittedOps.includes(op)) {
          throw new AppError(
            400,
            'INVALID_FILTER',
            `Operator '${op}' is not supported for '${rule.field}' of type '${targetField.type}' (allowed: ${permittedOps.join(', ')})`,
            [
              {
                path: `allowedFilters.${rule.field}`,
                message: `Operator '${op}' cannot be used on '${targetField.type}' fields`,
              },
            ],
          );
        }
      }
    }
  }

  if (params.sort !== undefined && params.sort !== null) {
    const sortField = fieldMap.get(params.sort.field);
    if (!sortField) {
      throw new AppError(
        400,
        'UNAUTHORIZED_FIELD',
        `Sort field '${params.sort.field}' does not exist on the target collection schema`,
        [{ path: 'sort.field', message: `Unknown collection field '${params.sort.field}'` }],
      );
    }
    if (sortField.type === 'json') {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Cannot sort directly on complex JSON field '${params.sort.field}'`,
        [{ path: 'sort.field', message: 'Choose a string, number, boolean, or date field' }],
      );
    }
  }
}

export function parseSelectedFields(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((item): item is string => typeof item === 'string');
}

export function parseAllowedFilters(raw: unknown): AllowedFilterRule[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const parsed = z.array(allowedFilterRuleSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

export function parseEndpointSort(raw: unknown): EndpointSortConfig | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const parsed = endpointSortSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
