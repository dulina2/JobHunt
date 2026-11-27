import type { Request, RequestHandler, Response } from 'express';
import { employerService } from '../services/employer.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getEmployerStats: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const stats = await employerService.getStats(req.user.id);
    res.status(200).json({ data: stats });
  },
);

export const listEmployerJobs: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const result = await employerService.listEmployerJobs(req.user.id, page, limit);
    res.status(200).json({ data: result });
  },
);
