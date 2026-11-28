import { prisma } from '../../services/prisma.service';
import type { DashboardSummary } from './analytics.schemas';

export class AnalyticsRepository {
  /**
   * Every repository query strictly filters by `userId`.
   * Phase 1 verifies user ownership on `users`; Phases 2-5 expand aggregate counts
   * across `collections`, `data_records`, `custom_endpoints`, and `api_request_logs`.
   */
  async getDashboardSummaryByUserId(
    userId: string,
    windowDays: number,
  ): Promise<DashboardSummary> {
    await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    return {
      collectionsCount: 0,
      recordsCount: 0,
      activeEndpointsCount: 0,
      totalRequestsCount: 0,
      windowDays,
      recentActivity: [],
    };
  }
}

export const analyticsRepository = new AnalyticsRepository();
