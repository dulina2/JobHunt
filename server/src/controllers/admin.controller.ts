import type { Request, RequestHandler, Response } from 'express';
import { adminService } from '../services/admin.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listAllJobs: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const result = await adminService.listAllJobs(page, limit);
  res.status(200).json({ data: result });
});

export const updateJobStatus: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const jobId = Number(req.params.id);
  const { status } = req.body as { status: string };
  if (!['open', 'paused', 'closed', 'removed'].includes(status)) {
    throw new AppError('Invalid status', 400, 'INVALID_STATUS');
  }
  await adminService.updateJobStatus(jobId, status, req.user.id, req.ip ?? null);
  res.status(200).json({ data: { message: 'Job status updated successfully' } });
});

export const listAllCompanies: RequestHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    const companies = await adminService.listAllCompanies();
    res.status(200).json({ data: { items: companies } });
  },
);

export const updateCompanyVerification: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    const companyId = Number(req.params.id);
    const { isVerified } = req.body as { isVerified: boolean };
    await adminService.updateCompanyVerification(
      companyId,
      Boolean(isVerified),
      req.user.id,
      req.ip ?? null,
    );
    res.status(200).json({ data: { message: 'Company verification updated successfully' } });
  },
);

export const listAuditLogs: RequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
  const logs = await adminService.listAuditLogs(limit);
  res.status(200).json({ data: { items: logs } });
});
