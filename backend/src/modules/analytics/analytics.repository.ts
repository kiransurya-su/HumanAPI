import { prisma } from '../../services/prisma.service';
import type { DashboardSummary, RecentActivityItem } from './analytics.schemas';

export class AnalyticsRepository {
  /**
   * Every query strictly filters by `userId`.
   */
  async getDashboardSummaryByUserId(
    userId: string,
    windowDays: number,
  ): Promise<DashboardSummary> {
    const windowStart = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

    const [
      collectionsCount,
      recordsCount,
      activeEndpointsCount,
      totalRequestsCount,
      recentLogs,
    ] = await Promise.all([
      prisma.collection.count({ where: { userId } }),
      prisma.dataRecord.count({ where: { userId } }),
      prisma.customEndpoint.count({ where: { userId, isActive: true } }),
      prisma.apiRequestLog.count({
        where: {
          userId,
          createdAt: { gte: windowStart },
        },
      }),
      prisma.apiRequestLog.findMany({
        where: { userId },
        include: {
          endpoint: {
            select: { name: true, slug: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    const recentActivity: RecentActivityItem[] = recentLogs.map((log) => ({
      id: log.id,
      type: 'request',
      title: `GET /v1/data/${log.endpoint.slug}`,
      subtitle: log.errorCode
        ? `${log.endpoint.name} · ${log.errorCode}`
        : log.endpoint.name,
      status: log.status,
      latencyMs: log.latencyMs,
      createdAt: log.createdAt.toISOString(),
    }));

    return {
      collectionsCount,
      recordsCount,
      activeEndpointsCount,
      totalRequestsCount,
      windowDays,
      recentActivity,
    };
  }
}

export const analyticsRepository = new AnalyticsRepository();
