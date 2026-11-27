import type { Request, RequestHandler, Response } from 'express';
import { applicationService } from '../services/application.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type {
  CreateApplicationInput,
  UpdateApplicationInput,
} from '../validators/application.validator.js';

export const listMyApplications: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const items = await applicationService.listMine(req.user);
    res.status(200).json({ data: { items } });
  },
);

export const getMyApplication: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const id = Number(req.params.id);
    const application = await applicationService.getMineById(id, req.user);
    res.status(200).json({ data: { application } });
  },
);

export const createApplication: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const input = req.body as CreateApplicationInput;
    const application = await applicationService.create(input, req.user, req.file);
    res.status(201).json({ data: { application } });
  },
);

export const updateApplication: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const id = Number(req.params.id);
    const input = req.body as UpdateApplicationInput;
    const application = await applicationService.updateMine(id, input, req.user);
    res.status(200).json({ data: { application } });
  },
);

export const downloadApplicationResume: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const id = Number(req.params.id);
    const { filePath, originalName, mimeType } = await applicationService.getResumeDownload(
      id,
      req.user,
    );

    const safeDownloadName = originalName.replace(/["\\\r\n]/g, '_');
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({
          error: { code: 'RESUME_FILE_MISSING', message: 'Resume file could not be found' },
        });
      }
    });
  },
);

export const deleteApplication: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const id = Number(req.params.id);
    await applicationService.removeMine(id, req.user);
    res.status(200).json({ data: { message: 'Application removed from tracker' } });
  },
);
