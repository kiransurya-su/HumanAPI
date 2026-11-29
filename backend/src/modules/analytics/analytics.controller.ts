import type { Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { sendSuccess } from '../../utils/response';
import type {
  AnalyticsSummaryQuery,
  AnalyticsUsageQuery,
} from './analytics.schemas';
import { analyticsService } from './analytics.service';

export class AnalyticsController {
  async getSummary(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { days } = req.query as unknown as AnalyticsSummaryQuery;
    const summary = await analyticsService.getSummary(req.authUser.id, days);
    sendSuccess(res, summary);
  }

  async getUsage(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { days, endpointId } = req.query as unknown as AnalyticsUsageQuery;
    const report = await analyticsService.getUsageReport(
      req.authUser.id,
      days,
      endpointId,
    );
    sendSuccess(res, report);
  }
}

export const analyticsController = new AnalyticsController();
