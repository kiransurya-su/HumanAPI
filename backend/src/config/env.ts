import dns from 'node:dns';
import net from 'node:net';
import dotenv from 'dotenv';
import { z } from 'zod';

// Prefer IPv4 DNS resolution and disable Node's multi-family Happy Eyeballs stall
// when ISP routers advertise unreachable IPv6 resolvers.
dns.setDefaultResultOrder('ipv4first');
if (typeof net.setDefaultAutoSelectFamily === 'function') {
  net.setDefaultAutoSelectFamily(false);
}

dotenv.config({ override: process.env['NODE_ENV'] !== 'test' });

const PLACEHOLDER_TOKENS = [
  '[PROJECT_REF]',
  '[DB_PASSWORD]',
  '[YOUR-PASSWORD]',
  'your-project-ref',
  'your-db-password',
  'sb_publishable_your_key',
  'sb_secret_your_key',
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

if (
  rawNodeEnv === 'development' &&
  process.env['SUPABASE_URL']?.includes('[PROJECT_REF]')
) {
  process.env['SUPABASE_URL'] = process.env['SUPABASE_URL'].replace(
    '[PROJECT_REF]',
    'your-project-ref',
  );
}

const rawEnvSchema = z.object({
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
  // Supports both modern `sb_publishable_*` / `sb_secret_*` keys and legacy `anon` / `service_role` names
  SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_JWKS_URL: z.string().url().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default('humanapi-exports'),
  SUPABASE_AUTO_CONFIRM_SIGNUP: z.enum(['true', 'false']).optional(),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(15),
  API_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60 * 1000),
  API_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
});

const parsed = rawEnvSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid backend environment configuration: ${formatted}`);
}

const resolvedPublishableKey =
  parsed.data.SUPABASE_PUBLISHABLE_KEY?.trim() ||
  parsed.data.SUPABASE_ANON_KEY?.trim() ||
  '';

const resolvedSecretKey =
  parsed.data.SUPABASE_SECRET_KEY?.trim() ||
  parsed.data.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
  '';

if (!resolvedPublishableKey) {
  throw new Error(
    'Invalid backend environment configuration: SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) is required',
  );
}

if (!resolvedSecretKey) {
  throw new Error(
    'Invalid backend environment configuration: SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) is required',
  );
}

export const isSupabasePlaceholderConfig =
  containsPlaceholder(parsed.data.SUPABASE_URL) ||
  containsPlaceholder(resolvedPublishableKey) ||
  containsPlaceholder(resolvedSecretKey);

export const isDatabasePlaceholderConfig =
  containsPlaceholder(parsed.data.DATABASE_URL) ||
  containsPlaceholder(parsed.data.DIRECT_URL);

if (
  parsed.data.NODE_ENV === 'production' &&
  (isSupabasePlaceholderConfig || isDatabasePlaceholderConfig)
) {
  throw new Error(
    'Refusing to start in production with placeholder Supabase or Database credentials.',
  );
}

const resolvedAutoConfirmSignup =
  parsed.data.SUPABASE_AUTO_CONFIRM_SIGNUP !== undefined
    ? parsed.data.SUPABASE_AUTO_CONFIRM_SIGNUP === 'true'
    : parsed.data.NODE_ENV === 'development';

export const env = {
  ...parsed.data,
  SUPABASE_PUBLISHABLE_KEY: resolvedPublishableKey,
  SUPABASE_SECRET_KEY: resolvedSecretKey,
  SUPABASE_AUTO_CONFIRM_SIGNUP: resolvedAutoConfirmSignup,
  SUPABASE_JWKS_URL:
    parsed.data.SUPABASE_JWKS_URL ??
    `${parsed.data.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`,
};

export type Env = typeof env;
