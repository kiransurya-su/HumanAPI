import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const PLACEHOLDER_TOKENS = [
  '[PROJECT_REF]',
  '[DB_PASSWORD]',
  'your-project-ref',
  'your-supabase-anon-or-publishable-key',
  'your-supabase-service-role-secret-key',
];

function containsPlaceholder(value: string | undefined): boolean {
  if (!value) {
    return false;
  }
  return PLACEHOLDER_TOKENS.some((token) => value.includes(token));
}

const rawNodeEnv = process.env['NODE_ENV'] ?? 'development';

// If developer copied `.env.example` with `[PROJECT_REF]`, normalize brackets in dev
// so `npm run dev:backend` can boot and print an actionable setup warning instead of crashing.
if (
  rawNodeEnv === 'development' &&
  process.env['SUPABASE_URL']?.includes('[PROJECT_REF]')
) {
  process.env['SUPABASE_URL'] = process.env['SUPABASE_URL'].replace(
    '[PROJECT_REF]',
    'your-project-ref',
  );
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:8081,http://localhost:19006')
    .transform((val) =>
      val
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DIRECT_URL: z.string().optional(),
  SUPABASE_URL: z.string().url('SUPABASE_URL must be a valid URL'),
  SUPABASE_ANON_KEY: z.string().min(1, 'SUPABASE_ANON_KEY is required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY is required'),
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default('humanapi-exports'),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(15),
  API_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60 * 1000),
  API_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid backend environment configuration: ${formatted}`);
}

export const isSupabasePlaceholderConfig =
  containsPlaceholder(parsed.data.SUPABASE_URL) ||
  containsPlaceholder(parsed.data.SUPABASE_ANON_KEY) ||
  containsPlaceholder(parsed.data.SUPABASE_SERVICE_ROLE_KEY);

if (parsed.data.NODE_ENV === 'production' && isSupabasePlaceholderConfig) {
  throw new Error(
    'Refusing to start in production with placeholder Supabase credentials in environment.',
  );
}

export const env = parsed.data;
export type Env = typeof env;
