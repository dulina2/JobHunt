import { jobRepository } from '../repositories/job.repository.js';
import { savedJobRepository } from '../repositories/savedJob.repository.js';
import type { SavedJobItem } from '../types/applications.js';
import { AppError } from '../utils/AppError.js';

export const savedJobService = {
  async listMine(userId: number): Promise<SavedJobItem[]> {
    return savedJobRepository.listByUser(userId);
  },

  async listMyIds(userId: number): Promise<number[]> {
    return savedJobRepository.listIdsByUser(userId);
  },

  async saveJob(userId: number, jobId: number): Promise<void> {
    const job = await jobRepository.findById(jobId);
    if (!job || job.status === 'removed') {
      throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    }
    await savedJobRepository.save(userId, jobId);
  },

  async unsaveJob(userId: number, jobId: number): Promise<void> {
    await savedJobRepository.unsave(userId, jobId);
  },
};
