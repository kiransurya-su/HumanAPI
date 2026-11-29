export interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl?: string | null;
  createdAt?: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number | null;
}

export interface AuthResponseData {
  user: AuthUser;
  session: AuthSession | null;
  emailConfirmationRequired?: boolean;
}

export interface RecentActivityItem {
  id: string;
  type: 'request' | 'endpoint' | 'collection' | 'record';
  title: string;
  subtitle: string;
  status: number | null;
  latencyMs: number | null;
  createdAt: string;
}

export interface DashboardSummary {
  collectionsCount: number;
  recordsCount: number;
  activeEndpointsCount: number;
  totalRequestsCount: number;
  windowDays: number;
  recentActivity: RecentActivityItem[];
}

export interface DailyUsagePoint {
  date: string;
  requests: number;
  errors: number;
  avgLatencyMs: number;
}

export interface EndpointUsageRankItem {
  endpointId: string;
  name: string;
  slug: string;
  path: string;
  isActive: boolean;
  requestsCount: number;
  errorCount: number;
  avgLatencyMs: number;
}

export interface ErrorBreakdownItem {
  errorCode: string;
  count: number;
}

export interface UsageLogStreamItem {
  id: string;
  endpointId: string;
  endpointName: string;
  endpointSlug: string;
  status: number;
  latencyMs: number;
  errorCode: string | null;
  tokenPrefix: string | null;
  createdAt: string;
}

export interface UsageAnalyticsReport {
  windowDays: number;
  endpointId: string | null;
  totals: {
    totalRequests: number;
    successCount: number;
    clientErrorCount: number;
    serverErrorCount: number;
    successRatePct: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
  };
  dailySeries: DailyUsagePoint[];
  topEndpoints: EndpointUsageRankItem[];
  errorBreakdown: ErrorBreakdownItem[];
  recentLogs: UsageLogStreamItem[];
}

export type CollectionFieldType = 'string' | 'number' | 'boolean' | 'date' | 'json';

export interface CollectionFieldDefinition {
  key: string;
  type: CollectionFieldType;
  required: boolean;
}

export interface CollectionItem {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  fields: CollectionFieldDefinition[];
  recordsCount: number;
  endpointsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DataRecordItem {
  id: string;
  collectionId: string;
  userId: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedRecordsResponse {
  data: DataRecordItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ExportCollectionBundle {
  collection: {
    id: string;
    name: string;
    description: string | null;
    fields: CollectionFieldDefinition[];
  };
  exportedAt: string;
  count: number;
  records: Array<Record<string, unknown>>;
  storagePath?: string;
}

export type FilterOperator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains';

export type SortDirection = 'asc' | 'desc';

export interface EndpointAllowedFilter {
  field: string;
  operators: FilterOperator[];
}

export interface EndpointSortConfig {
  field: string;
  direction: SortDirection;
}

export interface CustomEndpointItem {
  id: string;
  userId: string;
  collectionId: string;
  collectionName: string;
  collectionFields: CollectionFieldDefinition[];
  name: string;
  slug: string;
  path: string;
  method: 'GET';
  selectedFields: string[];
  allowedFilters: EndpointAllowedFilter[];
  sort: EndpointSortConfig | null;
  isActive: boolean;
  activeTokensCount: number;
  totalTokensCount: number;
  requestLogsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface EndpointPreviewResponse {
  endpoint: {
    id?: string;
    name?: string;
    slug: string;
    method: 'GET';
    path: string;
    isActive: boolean;
    selectedFields: string[];
    allowedFilters: EndpointAllowedFilter[];
    sort: EndpointSortConfig | null;
  };
  queryExamples: string[];
  sampleCurl: string;
  responsePayload: {
    data: Array<Record<string, unknown>>;
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  };
}

export interface EndpointRequestLogItem {
  id: string;
  endpointId: string;
  status: number;
  latencyMs: number;
  errorCode: string | null;
  token: {
    id: string;
    name: string;
    prefix: string;
  } | null;
  createdAt: string;
}

export interface PaginatedEndpointLogsResponse {
  data: EndpointRequestLogItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export type ApiTokenStatus = 'active' | 'revoked' | 'expired';

export interface ApiTokenItem {
  id: string;
  userId: string;
  endpointId: string;
  endpointName: string;
  endpointSlug: string;
  endpointPath: string;
  name: string;
  prefix: string;
  maskedPreview: string;
  status: ApiTokenStatus;
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface IssuedApiTokenResponse {
  token: ApiTokenItem;
  rawToken: string;
}

export interface ApiSuccessEnvelope<T> {
  data: T;
}

export interface ApiErrorDetail {
  path: string;
  message: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}
