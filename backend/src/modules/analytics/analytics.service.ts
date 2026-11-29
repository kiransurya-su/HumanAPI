import { analyticsRepository } from './analytics.repository';
import type { DashboardSummary, UsageAnalyticsReport } from './analytics.schemas';

export class AnalyticsService {
  async getSummary(userId: string, windowDays: number): Promise<DashboardSummary> {
    return analyticsRepository.getDashboardSummaryByUserId(userId, windowDays);
  }

  async getUsageReport(
    userId: string,
    windowDays: number,
    endpointId?: string,
  ): Promise<UsageAnalyticsReport> {
    return analyticsRepository.getUsageReportByUserId({
      userId,
      windowDays,
      endpointId,
    });
  }
}

export const analyticsService = new AnalyticsService();
