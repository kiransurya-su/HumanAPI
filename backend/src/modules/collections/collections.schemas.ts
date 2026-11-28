import { z } from 'zod';
import { COLLECTION_FIELD_TYPES } from '../../utils/record-validator';

const SAFE_FIELD_KEY_REGEX = /^[a-zA-Z][a-zA-Z0-9_]{0,62}$/;

export const collectionFieldSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(
      SAFE_FIELD_KEY_REGEX,
      'Field key must start with a letter and contain only letters, numbers, or underscores (max 63 chars)',
    ),
  type: z.enum(COLLECTION_FIELD_TYPES),
  required: z.boolean().default(false),
});

const uniqueFieldsArraySchema = z
  .array(collectionFieldSchema)
  .min(1, 'Collection must define at least 1 field')
  .max(64, 'Collection cannot exceed 64 fields')
  .superRefine((fields, ctx) => {
    const seen = new Set<string>();
    fields.forEach((field, index) => {
      const lower = field.key.toLowerCase();
      if (seen.has(lower)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, 'key'],
          message: `Duplicate field key '${field.key}' (case-insensitive)`,
        });
      }
      seen.add(lower);
    });
  });

export const collectionIdParamsSchema = z.object({
  id: z.string().uuid('Collection ID must be a valid UUID'),
});

export const createCollectionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Collection name is required')
    .max(80, 'Collection name cannot exceed 80 characters'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters')
    .nullable()
    .optional(),
  fields: uniqueFieldsArraySchema,
});

export const updateCollectionSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Collection name cannot be empty')
      .max(80, 'Collection name cannot exceed 80 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(500, 'Description cannot exceed 500 characters')
      .nullable()
      .optional(),
    fields: uniqueFieldsArraySchema.optional(),
  })
  .refine(
    (val) => val.name !== undefined || val.description !== undefined || val.fields !== undefined,
    { message: 'Provide at least one field to update' },
  );

export type CreateCollectionInput = z.infer<typeof createCollectionSchema>;
export type UpdateCollectionInput = z.infer<typeof updateCollectionSchema>;
export type CollectionIdParams = z.infer<typeof collectionIdParamsSchema>;
