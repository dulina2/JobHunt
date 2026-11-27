import crypto from 'crypto';
import { env } from '../config/env.js';
import { assertOwnership } from '../middleware/auth.js';
import { companyRepository } from '../repositories/company.repository.js';
import { jobRepository } from '../repositories/job.repository.js';
import { isEsTemporarilyUnavailable, logEsFallback, markEsAvailable } from '../search/esClient.js';
import { searchJobsEs, searchMapPinsEs, suggestJobsEs } from '../search/jobSearch.es.js';
import { jobSyncService } from '../search/jobSync.service.js';
import type { AuthenticatedUser } from '../types/auth.js';
import type {
  Job,
  JobMapPin,
  JobSearchResult,
  JobSuggestion,
  PaginatedResult,
  Skill,
} from '../types/jobs.js';
import { AppError } from '../utils/AppError.js';
import { sanitizeRichText, slugify } from '../utils/sanitize.js';
import type {
  CreateJobInput,
  JobMapPinsQuery,
  JobSearchQuery,
  UpdateJobInput,
} from '../validators/job.validator.js';

export const jobService = {
  async listPublic(params: {
    page: number;
    limit: number;
    companyId?: number;
  }): Promise<PaginatedResult<Job>> {
    return jobRepository.listPublicJobs(params);
  },

  async search(query: JobSearchQuery): Promise<JobSearchResult> {
    if (env.ELASTICSEARCH_ENABLED && !isEsTemporarilyUnavailable()) {
      try {
        const result = await searchJobsEs(query);
        markEsAvailable();
        return result;
      } catch (err) {
        logEsFallback('search', err);
      }
    }
    return jobRepository.searchJobs(query);
  },

  async suggest(prefix: string, limit: number): Promise<JobSuggestion[]> {
    if (env.ELASTICSEARCH_ENABLED && !isEsTemporarilyUnavailable()) {
      try {
        const items = await suggestJobsEs(prefix, limit);
        markEsAvailable();
        return items;
      } catch (err) {
        logEsFallback('suggest', err);
      }
    }
    return jobRepository.suggestJobs(prefix, limit);
  },

  async getMapPins(query: JobMapPinsQuery): Promise<JobMapPin[]> {
    if (env.ELASTICSEARCH_ENABLED && !isEsTemporarilyUnavailable()) {
      try {
        const items = await searchMapPinsEs(query);
        markEsAvailable();
        return items;
      } catch (err) {
        logEsFallback('map-pins', err);
      }
    }
    return jobRepository.searchMapPins(query);
  },

  async getSimilarJobs(jobId: number): Promise<Job[]> {
    const existing = await jobRepository.findById(jobId);
    if (!existing || existing.status === 'removed') {
      throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    }
    return jobRepository.findSimilarJobs(jobId, 4);
  },

  async listMine(
    actor: AuthenticatedUser,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<Job>> {
    return jobRepository.listByEmployerUser(actor.id, page, limit);
  },

  async getPublicById(id: number): Promise<Job> {
    const job = await jobRepository.findById(id);
    if (!job || job.status === 'removed') {
      throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    }
    return job;
  },

  async create(input: CreateJobInput, actor: AuthenticatedUser): Promise<Job> {
    const company = await companyRepository.findById(input.companyId);
    if (!company) {
      throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');
    }
    assertOwnership(company.ownerUserId, actor);

    const baseSlug = slugify(`${company.slug}-${input.title}`) || 'job';
    const suffix = crypto.randomBytes(3).toString('hex');

    const created = await jobRepository.create({
      companyId: company.id,
      postedByUserId: actor.id,
      title: input.title,
      slug: `${baseSlug}-${suffix}`,
      description: sanitizeRichText(input.description),
      jobType: input.jobType,
      workMode: input.workMode,
      experienceLevel: input.experienceLevel,
      salaryMin: input.salaryMin ?? null,
      salaryMax: input.salaryMax ?? null,
      salaryCurrency: input.salaryCurrency,
      locationAddress: input.locationAddress,
      city: input.city,
      country: input.country,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      status: input.status,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      skills: input.skills,
    });
    await jobSyncService.indexJob(created);
    return created;
  },

  async update(id: number, input: UpdateJobInput, actor: AuthenticatedUser): Promise<Job> {
    const existing = await jobRepository.findById(id);
    if (!existing || existing.status === 'removed') {
      throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    }

    const company = await companyRepository.findById(existing.companyId);
    if (!company) {
      throw new AppError('Parent company not found', 404, 'COMPANY_NOT_FOUND');
    }
    assertOwnership(company.ownerUserId, actor);

    const nextSalaryMin = input.salaryMin !== undefined ? input.salaryMin : existing.salaryMin;
    const nextSalaryMax = input.salaryMax !== undefined ? input.salaryMax : existing.salaryMax;
    if (nextSalaryMin !== null && nextSalaryMax !== null && nextSalaryMax < nextSalaryMin) {
      throw new AppError(
        'Maximum salary must be greater than or equal to minimum salary',
        400,
        'INVALID_SALARY_RANGE',
      );
    }

    const updated = await jobRepository.update(
      id,
      {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined
          ? { description: sanitizeRichText(input.description) }
          : {}),
        ...(input.jobType !== undefined ? { jobType: input.jobType } : {}),
        ...(input.workMode !== undefined ? { workMode: input.workMode } : {}),
        ...(input.experienceLevel !== undefined ? { experienceLevel: input.experienceLevel } : {}),
        ...(input.salaryMin !== undefined ? { salaryMin: input.salaryMin } : {}),
        ...(input.salaryMax !== undefined ? { salaryMax: input.salaryMax } : {}),
        ...(input.salaryCurrency !== undefined ? { salaryCurrency: input.salaryCurrency } : {}),
        ...(input.locationAddress !== undefined ? { locationAddress: input.locationAddress } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.country !== undefined ? { country: input.country } : {}),
        ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
        ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.expiresAt !== undefined
          ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }
          : {}),
      },
      input.skills,
    );

    if (!updated) {
      throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    }
    await jobSyncService.indexJob(updated);
    return updated;
  },

  async remove(id: number, actor: AuthenticatedUser): Promise<void> {
    const existing = await jobRepository.findById(id);
    if (!existing || existing.status === 'removed') {
      throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    }

    const company = await companyRepository.findById(existing.companyId);
    if (!company) {
      throw new AppError('Parent company not found', 404, 'COMPANY_NOT_FOUND');
    }
    assertOwnership(company.ownerUserId, actor);

    const deleted = await jobRepository.deleteById(id);
    if (!deleted) {
      throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    }
    await jobSyncService.removeJob(id);
  },

  async listSkills(): Promise<Skill[]> {
    return jobRepository.listSkills();
  },
};
