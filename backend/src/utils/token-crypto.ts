import crypto from 'node:crypto';

export interface GeneratedApiTokenMaterial {
  /** Full plaintext token shown ONCE to the owner: `hapi_<prefix>_<secret>` */
  rawToken: string;
  /** Non-sensitive identifier stored for UI display: `hapi_<8-hex>` */
  prefix: string;
  /** Hex-encoded SHA-256 digest persisted in `api_tokens.token_hash` */
  tokenHash: string;
}

const HAPI_TOKEN_FORMAT_REGEX = /^hapi_[a-f0-9]{8}_[A-Za-z0-9_-]{40,64}$/;

/**
 * Generates a high-entropy scoped API token using 32+ cryptographically random bytes:
 * - 4 random bytes (8 hex chars) for the human-readable prefix (`hapi_<8hex>`)
 * - 32 random bytes (256 bits, 43 base64url chars) for the secret payload
 */
export function generateScopedApiToken(): GeneratedApiTokenMaterial {
  const prefixHex = crypto.randomBytes(4).toString('hex');
  const secretPart = crypto.randomBytes(32).toString('base64url');
  const prefix = `hapi_${prefixHex}`;
  const rawToken = `${prefix}_${secretPart}`;
  const tokenHash = hashApiToken(rawToken);

  return {
    rawToken,
    prefix,
    tokenHash,
  };
}

/**
 * Computes a deterministic SHA-256 hex digest of a raw `hapi_` token.
 */
export function hashApiToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

/**
 * Fast structural check before performing any database lookup.
 */
export function isWellFormedHapiToken(candidate: string): boolean {
  return HAPI_TOKEN_FORMAT_REGEX.test(candidate);
}
