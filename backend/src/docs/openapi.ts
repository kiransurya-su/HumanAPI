export function buildOpenApiDocument(serverUrl = 'http://localhost:4000') {
  return {
    openapi: '3.0.3',
    info: {
      title: 'HumanAPI Platform Specification',
      version: '1.0.0',
      description:
        'Personal Data API Platform featuring strict separation between Plane A (Owner Control Plane authenticated with Supabase JWTs) and Plane B (Read-Only Consumer Data Gateway authenticated with SHA-256 hashed scoped `hapi_` tokens).',
    },
    servers: [
      {
        url: serverUrl,
        description: 'HumanAPI Gateway',
      },
    ],
    tags: [
      { name: 'System', description: 'Gateway health and OpenAPI discovery' },
      { name: 'Auth (Plane A)', description: 'Owner registration, login, refresh, and logout' },
      { name: 'Users (Plane A)', description: 'Authenticated owner profile' },
      { name: 'Collections (Plane A)', description: 'Typed JSONB schema collections' },
      { name: 'Records (Plane A)', description: 'Schema-validated personal documents & JSON import/export' },
      { name: 'Endpoints (Plane A)', description: 'Custom API Builder configuration, live preview & logs' },
      { name: 'API Tokens (Plane A)', description: 'Scoped 256-bit SHA-256 consumer credentials' },
      { name: 'Analytics (Plane A)', description: 'Owner dashboard summary & Plane B usage telemetry' },
      { name: 'Public Data (Plane B)', description: 'Read-only consumer endpoint execution (`/v1/data/{slug}`)' },
    ],
    components: {
      securitySchemes: {
        SupabaseOwnerJwt: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Plane A Supabase access token (`Authorization: Bearer <jwt>`). Rejected on `/v1/data/*`.',
        },
        ScopedHapiToken: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'hapi_<prefix>_<secret>',
          description:
            'Plane B scoped read-only API token (`Authorization: Bearer hapi_<prefix>_<secret>`). Rejected on `/api/v1/*`.',
        },
      },
      schemas: {
        ErrorEnvelope: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message'],
              properties: {
                code: {
                  type: 'string',
                  enum: [
                    'UNAUTHORIZED',
                    'FORBIDDEN',
                    'VALIDATION_ERROR',
                    'NOT_FOUND',
                    'CONFLICT',
                    'RATE_LIMITED',
                    'HTTPS_REQUIRED',
                    'AUTH_FAILED',
                    'EMAIL_NOT_CONFIRMED',
                    'SERVICE_UNAVAILABLE',
                    'INVALID_TOKEN',
                    'EXPIRED_TOKEN',
                    'REVOKED_TOKEN',
                    'ENDPOINT_DISABLED',
                    'INVALID_FILTER',
                    'UNAUTHORIZED_FIELD',
                    'COLLECTION_NOT_FOUND',
                    'INTERNAL_ERROR',
                  ],
                },
                message: { type: 'string' },
              },
            },
          },
        },
        CollectionField: {
          type: 'object',
          required: ['key', 'type', 'required'],
          properties: {
            key: { type: 'string', example: 'title' },
            type: {
              type: 'string',
              enum: ['string', 'number', 'boolean', 'date', 'json'],
            },
            required: { type: 'boolean', example: true },
          },
        },
        AllowedFilterRule: {
          type: 'object',
          required: ['field', 'operators'],
          properties: {
            field: { type: 'string', example: 'rating' },
            operators: {
              type: 'array',
              items: {
                type: 'string',
                enum: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains'],
              },
            },
          },
        },
      },
    },
    paths: {
      '/health': {
        get: {
          tags: ['System'],
          summary: 'Gateway health check',
          responses: {
            '200': { description: 'Service is healthy' },
          },
        },
      },
      '/api/v1/auth/register': {
        post: {
          tags: ['Auth (Plane A)'],
          summary: 'Register a new owner workspace account',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string', minLength: 8 },
                    displayName: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            '201': { description: 'Owner account created' },
            '409': { description: 'Email already registered' },
          },
        },
      },
      '/api/v1/auth/login': {
        post: {
          tags: ['Auth (Plane A)'],
          summary: 'Sign in with email and password',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'JWT session returned' },
            '401': { description: 'Invalid credentials' },
          },
        },
      },
      '/api/v1/users/me': {
        get: {
          tags: ['Users (Plane A)'],
          summary: 'Fetch current owner profile',
          security: [{ SupabaseOwnerJwt: [] }],
          responses: { '200': { description: 'Owner profile' } },
        },
        patch: {
          tags: ['Users (Plane A)'],
          summary: 'Update owner profile',
          security: [{ SupabaseOwnerJwt: [] }],
          responses: { '200': { description: 'Updated owner profile' } },
        },
      },
      '/api/v1/collections': {
        get: {
          tags: ['Collections (Plane A)'],
          summary: 'List owner collections',
          security: [{ SupabaseOwnerJwt: [] }],
          responses: { '200': { description: 'Array of user-owned collections' } },
        },
        post: {
          tags: ['Collections (Plane A)'],
          summary: 'Create a typed JSONB collection',
          security: [{ SupabaseOwnerJwt: [] }],
          responses: { '201': { description: 'Created collection' } },
        },
      },
      '/api/v1/collections/{id}': {
        get: {
          tags: ['Collections (Plane A)'],
          summary: 'Get collection by ID',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'Collection details' } },
        },
        patch: {
          tags: ['Collections (Plane A)'],
          summary: 'Update collection schema or metadata',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'Updated collection' } },
        },
        delete: {
          tags: ['Collections (Plane A)'],
          summary: 'Delete collection and cascade records/endpoints',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'Collection deleted' } },
        },
      },
      '/api/v1/collections/{collectionId}/records': {
        get: {
          tags: ['Records (Plane A)'],
          summary: 'List paginated collection records',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [
            { name: 'collectionId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 25 } },
          ],
          responses: { '200': { description: 'Paginated records' } },
        },
        post: {
          tags: ['Records (Plane A)'],
          summary: 'Insert a schema-validated JSONB record',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [
            { name: 'collectionId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          ],
          responses: { '201': { description: 'Created record' } },
        },
      },
      '/api/v1/endpoints': {
        get: {
          tags: ['Endpoints (Plane A)'],
          summary: 'List custom API endpoints',
          security: [{ SupabaseOwnerJwt: [] }],
          responses: { '200': { description: 'Custom endpoints list' } },
        },
        post: {
          tags: ['Endpoints (Plane A)'],
          summary: 'Publish a new custom read-only endpoint',
          security: [{ SupabaseOwnerJwt: [] }],
          responses: { '201': { description: 'Published endpoint' } },
        },
      },
      '/api/v1/endpoints/{id}': {
        get: {
          tags: ['Endpoints (Plane A)'],
          summary: 'Inspect custom endpoint contract',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'Endpoint details' } },
        },
        patch: {
          tags: ['Endpoints (Plane A)'],
          summary: 'Update custom endpoint fields, filters, sort, or active status',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'Updated endpoint' } },
        },
        delete: {
          tags: ['Endpoints (Plane A)'],
          summary: 'Delete custom endpoint and revoke tokens',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'Endpoint deleted' } },
        },
      },
      '/api/v1/endpoints/{id}/preview': {
        get: {
          tags: ['Endpoints (Plane A)'],
          summary: 'Preview projected consumer payload for saved endpoint',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'Projected sample payload & cURL' } },
        },
      },
      '/api/v1/endpoints/{id}/logs': {
        get: {
          tags: ['Endpoints (Plane A)'],
          summary: 'List paginated Plane B execution logs for an endpoint',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'Paginated request logs (redacted tokens)' } },
        },
      },
      '/api/v1/endpoints/{id}/tokens': {
        get: {
          tags: ['API Tokens (Plane A)'],
          summary: 'List scoped tokens for an endpoint (hashes never exposed)',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '200': { description: 'Token metadata list' } },
        },
        post: {
          tags: ['API Tokens (Plane A)'],
          summary: 'Mint a 256-bit scoped `hapi_` token (plaintext returned ONCE)',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: { '201': { description: 'Issued token metadata + one-time `rawToken`' } },
        },
      },
      '/api/v1/tokens/{id}': {
        delete: {
          tags: ['API Tokens (Plane A)'],
          summary: 'Revoke (or permanently remove with `?permanent=true`) an API token',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
            { name: 'permanent', in: 'query', schema: { type: 'boolean', default: false } },
          ],
          responses: { '200': { description: 'Token revoked or deleted' } },
        },
      },
      '/api/v1/analytics/summary': {
        get: {
          tags: ['Analytics (Plane A)'],
          summary: 'Owner dashboard summary metrics',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [{ name: 'days', in: 'query', schema: { type: 'integer', default: 30 } }],
          responses: { '200': { description: 'Dashboard summary' } },
        },
      },
      '/api/v1/analytics/usage': {
        get: {
          tags: ['Analytics (Plane A)'],
          summary: 'Detailed Plane B usage analytics, latency percentiles, daily series & error breakdown',
          security: [{ SupabaseOwnerJwt: [] }],
          parameters: [
            { name: 'days', in: 'query', schema: { type: 'integer', default: 30 } },
            { name: 'endpointId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          ],
          responses: { '200': { description: 'Detailed usage analytics' } },
        },
      },
      '/v1/data/{slug}': {
        get: {
          tags: ['Public Data (Plane B)'],
          summary: 'Execute a read-only query against a published custom endpoint',
          description:
            'Requires a scoped `hapi_<prefix>_<secret>` Bearer token. Supports whitelisted filters (`?field[op]=val`), field subsetting (`?fields=a,b`), sorting (`?sort=-rating`), and pagination (`?page=1&limit=20`, max `100`).',
          security: [{ ScopedHapiToken: [] }],
          parameters: [
            { name: 'slug', in: 'path', required: true, schema: { type: 'string', example: 'reading-list' } },
            { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
            { name: 'fields', in: 'query', schema: { type: 'string', example: 'title,author,rating' } },
            { name: 'sort', in: 'query', schema: { type: 'string', example: '-rating' } },
          ],
          responses: {
            '200': { description: 'Projected JSONB records + pagination metadata' },
            '400': {
              description: '`INVALID_FILTER` or `VALIDATION_ERROR`',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } } },
            },
            '401': {
              description: '`INVALID_TOKEN`, `EXPIRED_TOKEN`, or `REVOKED_TOKEN`',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } } },
            },
            '403': {
              description: '`ENDPOINT_DISABLED` or `UNAUTHORIZED_FIELD`',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } } },
            },
            '404': {
              description: '`COLLECTION_NOT_FOUND`',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } } },
            },
            '429': {
              description: '`RATE_LIMITED`',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } } },
            },
          },
        },
      },
    },
  };
}
