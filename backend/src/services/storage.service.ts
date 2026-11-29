import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { resilientSupabaseFetch } from '../utils/supabase-fetch';

export class StorageService {
  private readonly adminClient: SupabaseClient;

  constructor() {
    this.adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: resilientSupabaseFetch,
      },
    });
  }

  /**
   * Archives a user-scoped JSON export snapshot to Supabase Storage under `<userId>/<collectionId>-<ts>.json`.
   */
  async uploadExportSnapshot(params: {
    userId: string;
    collectionId: string;
    jsonPayload: string;
  }): Promise<string | null> {
    const objectPath = `${params.userId}/${params.collectionId}-${Date.now()}.json`;
    const { error } = await this.adminClient.storage
      .from(env.SUPABASE_STORAGE_BUCKET)
      .upload(objectPath, Buffer.from(params.jsonPayload, 'utf-8'), {
        contentType: 'application/json',
        upsert: false,
      });

    if (error) {
      logger.warn(
        { bucket: env.SUPABASE_STORAGE_BUCKET, errMessage: error.message },
        'Optional Supabase Storage snapshot upload skipped',
      );
      return null;
    }

    return objectPath;
  }
}

export const storageService = new StorageService();
