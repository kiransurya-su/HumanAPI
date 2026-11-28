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

export interface ApiSuccessEnvelope<T> {
  data: T;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: Array<{ path: string; message: string }>;
  };
}
