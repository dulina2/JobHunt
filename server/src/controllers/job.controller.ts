import type { Request, RequestHandler, Response } from 'express';
import { jobService } from '../services/job.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type {
  CreateJobInput,
  JobListQuery,
  JobMapPinsQuery,
  JobSearchQuery,
  JobSuggestQuery,
  UpdateJobInput,
} from '../validators/job.validator.js';

export const listJobs: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, companyId } = req.query as unknown as JobListQuery;
  const result = await jobService.listPublic({ page, limit, companyId });
  res.status(200).json({ data: result });
});

export const searchJobs: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as JobSearchQuery;
  const result = await jobService.search(query);
  res.status(200).json({ data: result });
});

export const suggestJobs: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const { q, limit } = req.query as unknown as JobSuggestQuery;
  const items = await jobService.suggest(q, limit);
  res.status(200).json({ data: { items } });
});

export const getJobMapPins: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as JobMapPinsQuery;
  const items = await jobService.getMapPins(query);
  res.status(200).json({ data: { items } });
});

export const getSimilarJobs: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const items = await jobService.getSimilarJobs(id);
  res.status(200).json({ data: { items } });
});

export const listMyJobs: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const { page, limit } = req.query as unknown as JobListQuery;
  const result = await jobService.listMine(req.user, page, limit);
  res.status(200).json({ data: result });
});

export const getJob: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const job = await jobService.getPublicById(id);
  res.status(200).json({ data: { job } });
});

export const createJob: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const input = req.body as CreateJobInput;
  const job = await jobService.create(input, req.user);
  res.status(201).json({ data: { job } });
});

export const updateJob: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const id = Number(req.params.id);
  const input = req.body as UpdateJobInput;
  const job = await jobService.update(id, input, req.user);
  res.status(200).json({ data: { job } });
});

export const deleteJob: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const id = Number(req.params.id);
  await jobService.remove(id, req.user);
  res.status(200).json({ data: { message: 'Job deleted successfully' } });
});

export const listSkills: RequestHandler = asyncHandler(async (_req: Request, res: Response) => {
  const skills = await jobService.listSkills();
  res.status(200).json({ data: { items: skills } });
});
