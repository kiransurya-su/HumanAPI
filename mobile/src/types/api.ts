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
