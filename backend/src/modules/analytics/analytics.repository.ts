import { prisma } from '../../services/prisma.service';
import type {
  DailyUsagePoint,
  DashboardSummary,
  EndpointUsageRankItem,
  ErrorBreakdownItem,
  RecentActivityItem,
  UsageAnalyticsReport,
} from './analytics.schemas';

function computePercentile(sortedValues: number[], percentile: number): number {
  if (sortedValues.length === 0) {
    return 0;
  }
  const index = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((percentile / 100) * sortedValues.length) - 1),
  );
  return sortedValues[index] ?? 0;
}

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

  /**
   * Detailed Plane B usage report strictly isolated to `userId`.
   */
  async getUsageReportByUserId(params: {
    userId: string;
    windowDays: number;
    endpointId?: string;
  }): Promise<UsageAnalyticsReport> {
    const windowStart = new Date(
      Date.now() - params.windowDays * 24 * 60 * 60 * 1000,
    );

    const [logs, endpoints] = await Promise.all([
      prisma.apiRequestLog.findMany({
        where: {
          userId: params.userId,
          createdAt: { gte: windowStart },
          ...(params.endpointId ? { endpointId: params.endpointId } : {}),
        },
        include: {
          endpoint: {
            select: {
              id: true,
              name: true,
              slug: true,
              isActive: true,
            },
          },
          token: {
            select: {
              prefix: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 2000,
      }),
      prisma.customEndpoint.findMany({
        where: { userId: params.userId },
        select: {
          id: true,
          name: true,
          slug: true,
          isActive: true,
        },
      }),
    ]);

    let successCount = 0;
    let clientErrorCount = 0;
    let serverErrorCount = 0;
    let totalLatency = 0;
    const latencies: number[] = [];

    const dailyBuckets = new Map<
      string,
      { requests: number; errors: number; latencySum: number }
    >();
    const endpointBuckets = new Map<
      string,
      {
        endpointId: string;
        name: string;
        slug: string;
        isActive: boolean;
        requestsCount: number;
        errorCount: number;
        latencySum: number;
      }
    >();
    const errorCounts = new Map<string, number>();

    // Seed last min(windowDays, 14) days so chart always shows continuous dates
    const chartDays = Math.min(params.windowDays, 14);
    for (let i = chartDays - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const dateKey = d.toISOString().slice(0, 10);
      dailyBuckets.set(dateKey, { requests: 0, errors: 0, latencySum: 0 });
    }

    for (const ep of endpoints) {
      if (params.endpointId && ep.id !== params.endpointId) continue;
      endpointBuckets.set(ep.id, {
        endpointId: ep.id,
        name: ep.name,
        slug: ep.slug,
        isActive: ep.isActive,
        requestsCount: 0,
        errorCount: 0,
        latencySum: 0,
      });
    }

    for (const log of logs) {
      const isOk = log.status >= 200 && log.status < 300;
      if (isOk) {
        successCount++;
      } else if (log.status >= 400 && log.status < 500) {
        clientErrorCount++;
      } else if (log.status >= 500) {
        serverErrorCount++;
      }

      totalLatency += log.latencyMs;
      latencies.push(log.latencyMs);

      if (log.errorCode) {
        errorCounts.set(log.errorCode, (errorCounts.get(log.errorCode) ?? 0) + 1);
      }

      const dateKey = log.createdAt.toISOString().slice(0, 10);
      const dayBucket = dailyBuckets.get(dateKey);
      if (dayBucket) {
        dayBucket.requests++;
        if (!isOk) dayBucket.errors++;
        dayBucket.latencySum += log.latencyMs;
      }

      const epBucket = endpointBuckets.get(log.endpointId) ?? {
        endpointId: log.endpointId,
        name: log.endpoint.name,
        slug: log.endpoint.slug,
        isActive: log.endpoint.isActive,
        requestsCount: 0,
        errorCount: 0,
        latencySum: 0,
      };
      epBucket.requestsCount++;
      if (!isOk) epBucket.errorCount++;
      epBucket.latencySum += log.latencyMs;
      endpointBuckets.set(log.endpointId, epBucket);
    }

    latencies.sort((a, b) => a - b);
    const totalRequests = logs.length;
    const avgLatencyMs =
      totalRequests > 0 ? Math.round(totalLatency / totalRequests) : 0;
    const p95LatencyMs = computePercentile(latencies, 95);
    const successRatePct =
      totalRequests > 0
        ? Math.round((successCount / totalRequests) * 1000) / 10
        : 100;

    const dailySeries: DailyUsagePoint[] = Array.from(dailyBuckets.entries()).map(
      ([date, b]) => ({
        date,
        requests: b.requests,
        errors: b.errors,
        avgLatencyMs: b.requests > 0 ? Math.round(b.latencySum / b.requests) : 0,
      }),
    );

    const topEndpoints: EndpointUsageRankItem[] = Array.from(
      endpointBuckets.values(),
    )
      .sort((a, b) => b.requestsCount - a.requestsCount)
      .map((b) => ({
        endpointId: b.endpointId,
        name: b.name,
        slug: b.slug,
        path: `/v1/data/${b.slug}`,
        isActive: b.isActive,
        requestsCount: b.requestsCount,
        errorCount: b.errorCount,
        avgLatencyMs:
          b.requestsCount > 0 ? Math.round(b.latencySum / b.requestsCount) : 0,
      }));

    const errorBreakdown: ErrorBreakdownItem[] = Array.from(errorCounts.entries())
      .map(([errorCode, count]) => ({ errorCode, count }))
      .sort((a, b) => b.count - a.count);

    return {
      windowDays: params.windowDays,
      endpointId: params.endpointId ?? null,
      totals: {
        totalRequests,
        successCount,
        clientErrorCount,
        serverErrorCount,
        successRatePct,
        avgLatencyMs,
        p95LatencyMs,
      },
      dailySeries,
      topEndpoints,
      errorBreakdown,
      recentLogs: logs.slice(0, 25).map((log) => ({
        id: log.id,
        endpointId: log.endpointId,
        endpointName: log.endpoint.name,
        endpointSlug: log.endpoint.slug,
        status: log.status,
        latencyMs: log.latencyMs,
        errorCode: log.errorCode,
        tokenPrefix: log.token?.prefix ?? null,
        createdAt: log.createdAt.toISOString(),
      })),
    };
  }
}

export const analyticsRepository = new AnalyticsRepository();
