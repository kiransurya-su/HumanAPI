import { z } from 'zod';

const SAFE_FIELD_KEY_REGEX = /^[a-zA-Z][a-zA-Z0-9_]{0,62}$/;

export const FIELD_TYPE_OPTIONS = [
  'string',
  'number',
  'boolean',
  'date',
  'json',
] as const;

export const collectionFieldFormSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(
      SAFE_FIELD_KEY_REGEX,
      'Must start with a letter and use only letters, digits, or _',
    ),
  type: z.enum(FIELD_TYPE_OPTIONS),
  required: z.boolean(),
});

export const collectionFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Collection name is required')
    .max(80, 'Name cannot exceed 80 characters'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters')
    .optional(),
  fields: z
    .array(collectionFieldFormSchema)
    .min(1, 'Define at least one field')
    .max(64, 'Maximum 64 fields per collection')
    .superRefine((fields, ctx) => {
      const seen = new Set<string>();
      fields.forEach((field, index) => {
        const lower = field.key.trim().toLowerCase();
        if (lower && seen.has(lower)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, 'key'],
            message: `Duplicate field key '${field.key}'`,
          });
        }
        seen.add(lower);
      });
    }),
});

export type CollectionFormValues = z.infer<typeof collectionFormSchema>;
