import { AppError } from './errors';

export const COLLECTION_FIELD_TYPES = ['string', 'number', 'boolean', 'date', 'json'] as const;
export type CollectionFieldType = (typeof COLLECTION_FIELD_TYPES)[number];

export interface CollectionFieldDefinition {
  key: string;
  type: CollectionFieldType;
  required: boolean;
}

export interface RecordValidationIssue {
  path: string;
  message: string;
}

const ISO_DATE_PATTERN =
  /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

function isValidIsoDateString(val: unknown): val is string {
  if (typeof val !== 'string' || !ISO_DATE_PATTERN.test(val)) {
    return false;
  }
  const timestamp = Date.parse(val);
  return !Number.isNaN(timestamp);
}

function isPlainJsonValue(val: unknown): boolean {
  if (val === null || val === undefined) {
    return false;
  }
  if (Array.isArray(val)) {
    return true;
  }
  return typeof val === 'object';
}

export function parseCollectionFields(rawFields: unknown): CollectionFieldDefinition[] {
  if (!Array.isArray(rawFields)) {
    return [];
  }
  return rawFields as CollectionFieldDefinition[];
}

/**
 * Validates incoming record JSON payload strictly against a Collection's field definitions.
 * - Rejects unknown keys not declared in the collection schema.
 * - Enforces `required: true` fields are present and non-null.
 * - Enforces exact field types (`string`, `number`, `boolean`, `date`, `json`).
 */
export function validateRecordDataAgainstFields(
  rawData: unknown,
  fields: CollectionFieldDefinition[],
  rowPrefix = '',
): Record<string, unknown> {
  if (typeof rawData !== 'object' || rawData === null || Array.isArray(rawData)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Record data must be a JSON object', [
      {
        path: rowPrefix || 'data',
        message: 'Expected a key-value JSON object',
      },
    ]);
  }

  const input = rawData as Record<string, unknown>;
  const fieldMap = new Map<string, CollectionFieldDefinition>(
    fields.map((field) => [field.key, field]),
  );
  const issues: RecordValidationIssue[] = [];
  const sanitized: Record<string, unknown> = {};

  // 1. Reject undeclared keys
  for (const key of Object.keys(input)) {
    if (!fieldMap.has(key)) {
      issues.push({
        path: rowPrefix ? `${rowPrefix}.${key}` : `data.${key}`,
        message: `Field '${key}' is not defined in this collection schema`,
      });
    }
  }

  // 2. Validate required presence and runtime type for each declared field
  for (const field of fields) {
    const value = input[field.key];
    const fieldPath = rowPrefix ? `${rowPrefix}.${field.key}` : `data.${field.key}`;

    if (value === undefined || value === null) {
      if (field.required) {
        issues.push({
          path: fieldPath,
          message: `Required field '${field.key}' (${field.type}) is missing`,
        });
      } else if (value === null) {
        sanitized[field.key] = null;
      }
      continue;
    }

    switch (field.type) {
      case 'string': {
        if (typeof value !== 'string') {
          issues.push({
            path: fieldPath,
            message: `Field '${field.key}' must be a string`,
          });
        } else if (field.required && value.trim().length === 0) {
          issues.push({
            path: fieldPath,
            message: `Required string field '${field.key}' cannot be empty`,
          });
        } else {
          sanitized[field.key] = value;
        }
        break;
      }
      case 'number': {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          issues.push({
            path: fieldPath,
            message: `Field '${field.key}' must be a finite number`,
          });
        } else {
          sanitized[field.key] = value;
        }
        break;
      }
      case 'boolean': {
        if (typeof value !== 'boolean') {
          issues.push({
            path: fieldPath,
            message: `Field '${field.key}' must be a boolean`,
          });
        } else {
          sanitized[field.key] = value;
        }
        break;
      }
      case 'date': {
        if (!isValidIsoDateString(value)) {
          issues.push({
            path: fieldPath,
            message: `Field '${field.key}' must be a valid ISO-8601 date or timestamp string`,
          });
        } else {
          sanitized[field.key] = value;
        }
        break;
      }
      case 'json': {
        if (!isPlainJsonValue(value)) {
          issues.push({
            path: fieldPath,
            message: `Field '${field.key}' must be a JSON object or array`,
          });
        } else {
          sanitized[field.key] = value;
        }
        break;
      }
    }
  }

  if (issues.length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Record data failed collection schema validation',
      issues,
    );
  }

  return sanitized;
}
