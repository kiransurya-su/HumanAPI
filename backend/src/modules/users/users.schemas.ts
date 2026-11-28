import { z } from 'zod';

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name cannot be empty')
    .max(80, 'Display name cannot exceed 80 characters')
    .optional(),
  avatarUrl: z.string().url('Avatar URL must be valid').nullable().optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
