import type { Request, RequestHandler, Response } from 'express';
import { getHealthReport, getReadinessReport } from '../services/health.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getHealth: RequestHandler = asyncHandler(async (_req: Request, res: Response) => {
  const report = getHealthReport();
  res.status(200).json({ data: report });
});

export const getReady: RequestHandler = asyncHandler(async (_req: Request, res: Response) => {
  const report = await getReadinessReport();
  const statusCode = report.status === 'ok' ? 200 : 503;
  res.status(statusCode).json({ data: report });
});
