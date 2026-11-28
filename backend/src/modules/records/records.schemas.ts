import { z } from 'zod';

export const collectionRecordsParamsSchema = z.object({
  collectionId: z.string().uuid('Collection ID must be a valid UUID'),
});

export const recordIdParamsSchema = z.object({
  id: z.string().uuid('Record ID must be a valid UUID'),
});

export const listRecordsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const createRecordSchema = z.object({
  data: z.record(z.string(), z.unknown()),
});

export const updateRecordSchema = z.object({
  data: z.record(z.string(), z.unknown()),
});

export const importRecordsSchema = z.object({
  records: z
    .array(z.record(z.string(), z.unknown()))
    .min(1, 'Provide at least 1 record to import')
    .max(500, 'Cannot import more than 500 records in a single batch'),
});

export const exportRecordsQuerySchema = z.object({
  archive: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
});

export type CollectionRecordsParams = z.infer<typeof collectionRecordsParamsSchema>;
export type RecordIdParams = z.infer<typeof recordIdParamsSchema>;
export type ListRecordsQuery = z.infer<typeof listRecordsQuerySchema>;
export type CreateRecordInput = z.infer<typeof createRecordSchema>;
export type UpdateRecordInput = z.infer<typeof updateRecordSchema>;
export type ImportRecordsInput = z.infer<typeof importRecordsSchema>;
export type ExportRecordsQuery = z.infer<typeof exportRecordsQuerySchema>;
