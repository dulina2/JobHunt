import type { Request, RequestHandler, Response } from 'express';
import { savedJobService } from '../services/savedJob.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listSavedJobs: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const items = await savedJobService.listMine(req.user.id);
  res.status(200).json({ data: { items } });
});

export const listSavedJobIds: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const ids = await savedJobService.listMyIds(req.user.id);
  res.status(200).json({ data: { ids } });
});

export const saveJob: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const jobId = Number(req.params.jobId);
  await savedJobService.saveJob(req.user.id, jobId);
  res.status(200).json({ data: { jobId, saved: true } });
});

export const unsaveJob: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const jobId = Number(req.params.jobId);
  await savedJobService.unsaveJob(req.user.id, jobId);
  res.status(200).json({ data: { jobId, saved: false } });
});
