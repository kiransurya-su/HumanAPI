import type { Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { sendSuccess } from '../../utils/response';
import type { AnalyticsSummaryQuery } from './analytics.schemas';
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
}

export const analyticsController = new AnalyticsController();
