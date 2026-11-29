import { z } from 'zod';
import type { CollectionFieldType, FilterOperator } from '@/types/api';

export const FILTER_OPERATORS: readonly FilterOperator[] = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'contains',
] as const;

export const ALLOWED_OPERATORS_BY_TYPE: Record<
  CollectionFieldType,
  readonly FilterOperator[]
> = {
  string: ['eq', 'neq', 'contains'],
  number: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'],
  boolean: ['eq', 'neq'],
  date: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'],
  json: ['eq', 'neq', 'contains'],
};

export const OPERATOR_LABELS: Record<
  FilterOperator,
  { short: string; description: string }
> = {
  eq: { short: 'eq', description: 'Equals (=)' },
  neq: { short: 'neq', description: 'Not equal (!=)' },
  gt: { short: 'gt', description: 'Greater than (>)' },
  gte: { short: 'gte', description: 'Greater or equal (>=)' },
  lt: { short: 'lt', description: 'Less than (<)' },
  lte: { short: 'lte', description: 'Less or equal (<=)' },
  contains: { short: 'contains', description: 'Substring / JSON match' },
};

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyEndpointName(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export const endpointIdentitySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Endpoint name is required')
    .max(80, 'Endpoint name cannot exceed 80 characters'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'Slug must be at least 2 characters')
    .max(64, 'Slug cannot exceed 64 characters')
    .regex(
      SLUG_REGEX,
      'Use lowercase letters, numbers, and single hyphens (e.g. reading-list)',
    ),
});

export type EndpointIdentityFormValues = z.infer<typeof endpointIdentitySchema>;
