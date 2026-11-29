import { z } from 'zod';

export const endpointIdTokenParamsSchema = z.object({
  id: z.string().uuid('Endpoint ID must be a valid UUID'),
});

export const tokenIdParamsSchema = z.object({
  id: z.string().uuid('Token ID must be a valid UUID'),
});

export const createApiTokenSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Token name is required')
      .max(80, 'Token name cannot exceed 80 characters')
      .default('Default Consumer Token'),
    expiresInDays: z.coerce
      .number()
      .int()
      .min(1, 'Expiry must be at least 1 day')
      .max(3650, 'Expiry cannot exceed 10 years')
      .nullable()
      .optional(),
    expiresAt: z
      .string()
      .datetime({ message: 'expiresAt must be a valid ISO-8601 timestamp' })
      .nullable()
      .optional(),
  })
  .superRefine((val, ctx) => {
    if (val.expiresAt) {
      const ts = Date.parse(val.expiresAt);
      if (Number.isNaN(ts) || ts <= Date.now()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['expiresAt'],
          message: 'expiresAt must be in the future',
        });
      }
    }
  });

export const deleteApiTokenQuerySchema = z.object({
  permanent: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export type CreateApiTokenInput = z.infer<typeof createApiTokenSchema>;
export type DeleteApiTokenQuery = z.infer<typeof deleteApiTokenQuerySchema>;
