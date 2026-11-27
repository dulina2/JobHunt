import { assertOwnership } from '../middleware/auth.js';
import { applicationRepository } from '../repositories/application.repository.js';
import { jobRepository } from '../repositories/job.repository.js';
import type { ApplicationItem } from '../types/applications.js';
import type { AuthenticatedUser } from '../types/auth.js';
import { AppError } from '../utils/AppError.js';
import {
  deleteStoredResume,
  inspectAndSaveResume,
  resolveConfinedResumePath,
  type SavedResumeMetadata,
} from '../utils/resumeStorage.js';
import type {
  CreateApplicationInput,
  UpdateApplicationInput,
} from '../validators/application.validator.js';

export const applicationService = {
  async listMine(actor: AuthenticatedUser): Promise<ApplicationItem[]> {
    return applicationRepository.listByUser(actor.id);
  },

  async getMineById(id: number, actor: AuthenticatedUser): Promise<ApplicationItem> {
    const app = await applicationRepository.findById(id);
    if (!app) {
      throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
    }
    assertOwnership(app.userId, actor);
    return app;
  },

  async create(
    input: CreateApplicationInput,
    actor: AuthenticatedUser,
    resumeFile?: Express.Multer.File,
  ): Promise<ApplicationItem> {
    const job = await jobRepository.findById(input.jobId);
    if (!job || job.status === 'removed') {
      throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    }
    if (job.status !== 'open' && input.status === 'applied') {
      throw new AppError('This job is no longer accepting applications', 400, 'JOB_CLOSED');
    }

    const existing = await applicationRepository.findByUserAndJob(actor.id, input.jobId);
    if (existing) {
      throw new AppError(
        'You have already saved or applied to this job in your tracker',
        409,
        'APPLICATION_EXISTS',
      );
    }

    let savedResume: SavedResumeMetadata | null = null;
    if (resumeFile) {
      savedResume = await inspectAndSaveResume(resumeFile);
    }

    try {
      const eventNote =
        input.status === 'saved'
          ? 'Added to application tracker (Saved)'
          : savedResume
            ? `Submitted application with resume (${savedResume.originalName})`
            : 'Submitted application via JobHunt';

      return await applicationRepository.createWithEvent({
        jobId: job.id,
        userId: actor.id,
        status: input.status,
        coverLetter: input.coverLetter ?? null,
        resumeStorageKey: savedResume?.storageKey ?? null,
        resumeOriginalName: savedResume?.originalName ?? null,
        resumeMimeType: savedResume?.mimeType ?? null,
        resumeSizeBytes: savedResume?.sizeBytes ?? null,
        seekerNotes: input.seekerNotes ?? null,
        eventNote,
      });
    } catch (error) {
      if (savedResume) {
        await deleteStoredResume(savedResume.storageKey);
      }
      throw error;
    }
  },

  async updateMine(
    id: number,
    input: UpdateApplicationInput,
    actor: AuthenticatedUser,
  ): Promise<ApplicationItem> {
    const existing = await applicationRepository.findById(id);
    if (!existing) {
      throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
    }
    assertOwnership(existing.userId, actor);

    const updated = await applicationRepository.updateBySeeker({
      id,
      actorUserId: actor.id,
      previousStatus: existing.status,
      nextStatus: input.status,
      seekerNotes: input.seekerNotes,
      eventNote: input.note,
    });

    if (!updated) {
      throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
    }
    return updated;
  },

  async getResumeDownload(
    id: number,
    actor: AuthenticatedUser,
  ): Promise<{ filePath: string; originalName: string; mimeType: string }> {
    const record = await applicationRepository.findResumeByApplicationId(id);
    if (!record) {
      throw new AppError('Resume not found for this application', 404, 'RESUME_NOT_FOUND');
    }

    const isOwner = record.userId === actor.id;
    const isEmployerOwner = actor.role === 'employer' && record.companyOwnerUserId === actor.id;
    const isAdmin = actor.role === 'admin';

    if (!isOwner && !isEmployerOwner && !isAdmin) {
      throw new AppError('You do not have permission to access this resume', 403, 'FORBIDDEN');
    }

    const filePath = resolveConfinedResumePath(record.storageKey);
    return {
      filePath,
      originalName: record.originalName,
      mimeType: record.mimeType,
    };
  },

  async removeMine(id: number, actor: AuthenticatedUser): Promise<void> {
    const existing = await applicationRepository.findById(id);
    if (!existing) {
      throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
    }
    assertOwnership(existing.userId, actor);

    const { deleted, resumeStorageKey } = await applicationRepository.deleteById(id);
    if (!deleted) {
      throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
    }
    if (resumeStorageKey) {
      await deleteStoredResume(resumeStorageKey);
    }
  },
};
