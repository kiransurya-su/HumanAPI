import { z } from 'zod';

export const analyticsSummaryQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
});

export const analyticsUsageQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
  endpointId: z.string().uuid('endpointId must be a valid UUID').optional(),
});

export type AnalyticsSummaryQuery = z.infer<typeof analyticsSummaryQuerySchema>;
export type AnalyticsUsageQuery = z.infer<typeof analyticsUsageQuerySchema>;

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
