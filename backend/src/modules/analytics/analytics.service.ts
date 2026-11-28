import { analyticsRepository } from './analytics.repository';
import type { DashboardSummary } from './analytics.schemas';

export class AnalyticsService {
  async getSummary(userId: string, windowDays: number): Promise<DashboardSummary> {
    return analyticsRepository.getDashboardSummaryByUserId(userId, windowDays);
  }
}

export const analyticsService = new AnalyticsService();
