import { z } from 'zod';

export const analyticsSummaryQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
});

export type AnalyticsSummaryQuery = z.infer<typeof analyticsSummaryQuerySchema>;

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
