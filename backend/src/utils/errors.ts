export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'HTTPS_REQUIRED'
  | 'AUTH_FAILED'
  | 'EMAIL_NOT_CONFIRMED'
  | 'SERVICE_UNAVAILABLE'
  | 'INVALID_TOKEN'
  | 'EXPIRED_TOKEN'
  | 'REVOKED_TOKEN'
  | 'ENDPOINT_DISABLED'
  | 'INVALID_FILTER'
  | 'UNAUTHORIZED_FIELD'
  | 'COLLECTION_NOT_FOUND'
  | 'CONFIG_ERROR'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: unknown;

  constructor(statusCode: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
