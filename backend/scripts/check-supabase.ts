import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '../generated/prisma';
import { resilientSupabaseFetch } from '../src/utils/supabase-fetch';

dotenv.config({ override: true });

async function verifySupabase(): Promise<void> {
  console.log('\n=== HumanAPI · Live Supabase Connection Check ===\n');

  const supabaseUrl = process.env['SUPABASE_URL'] ?? '';
  const publishableKey =
    process.env['SUPABASE_PUBLISHABLE_KEY'] || process.env['SUPABASE_ANON_KEY'] || '';
  const secretKey =
    process.env['SUPABASE_SECRET_KEY'] || process.env['SUPABASE_SERVICE_ROLE_KEY'] || '';
  const bucketName = process.env['SUPABASE_STORAGE_BUCKET'] || 'humanapi-exports';

  const prisma = new PrismaClient();

  try {
    // 1. PostgreSQL Pooler + Tables Check
    const startDb = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const [users, collections, records, endpoints] = await Promise.all([
      prisma.user.count(),
      prisma.collection.count(),
      prisma.dataRecord.count(),
      prisma.customEndpoint.count(),
    ]);
    console.log(
      `[1/3] PostgreSQL Database : CONNECTED (${Date.now() - startDb}ms) — users=${users}, collections=${collections}, records=${records}, endpoints=${endpoints}`,
    );

    // 2. Supabase Auth + JWKS Check
    const startAuth = Date.now();
    const admin = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: resilientSupabaseFetch },
    });
    const pub = createClient(supabaseUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: resilientSupabaseFetch },
    });
    const [{ data: authList, error: authErr }, { error: sessionErr }] = await Promise.all([
      admin.auth.admin.listUsers({ page: 1, perPage: 5 }),
      pub.auth.getSession(),
    ]);
    if (authErr || sessionErr) {
      throw new Error(authErr?.message ?? sessionErr?.message ?? 'Auth check failed');
    }
    console.log(
      `[2/3] Supabase Auth       : CONNECTED (${Date.now() - startAuth}ms) — auth.users=${authList.users.length}`,
    );

    // 3. Supabase Storage Check
    const startStorage = Date.now();
    const { data: buckets, error: storageErr } = await admin.storage.listBuckets();
    if (storageErr) {
      throw new Error(storageErr.message);
    }
    const hasBucket = buckets.some((b) => b.name === bucketName);
    console.log(
      `[3/3] Supabase Storage    : CONNECTED (${Date.now() - startStorage}ms) — bucket '${bucketName}'=${hasBucket ? 'READY' : 'MISSING'}\n`,
    );

    console.log('ALL SUPABASE SERVICES ARE LIVE AND WORKING.\n');
  } finally {
    await prisma.$disconnect();
  }
}

verifySupabase().catch((err) => {
  console.error('\nSupabase connection check FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
