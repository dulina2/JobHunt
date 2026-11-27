import crypto from 'crypto';
import { assertOwnership } from '../middleware/auth.js';
import { companyRepository } from '../repositories/company.repository.js';
import { jobRepository } from '../repositories/job.repository.js';
import { jobSyncService } from '../search/jobSync.service.js';
import type { AuthenticatedUser } from '../types/auth.js';
import type { Company, PaginatedResult } from '../types/jobs.js';
import { AppError } from '../utils/AppError.js';
import { sanitizeRichText, slugify } from '../utils/sanitize.js';
import type { CreateCompanyInput, UpdateCompanyInput } from '../validators/company.validator.js';

export const companyService = {
  async listPublic(page: number, limit: number): Promise<PaginatedResult<Company>> {
    return companyRepository.listCompanies(page, limit);
  },

  async listMine(actor: AuthenticatedUser): Promise<Company[]> {
    return companyRepository.listByOwner(actor.id);
  },

  async getById(id: number): Promise<Company> {
    const company = await companyRepository.findById(id);
    if (!company) {
      throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');
    }
    return company;
  },

  async create(input: CreateCompanyInput, actor: AuthenticatedUser): Promise<Company> {
    const baseSlug = slugify(input.name) || 'company';
    const suffix = crypto.randomBytes(3).toString('hex');

    return companyRepository.create({
      ownerUserId: actor.id,
      name: input.name,
      slug: `${baseSlug}-${suffix}`,
      description: input.description ? sanitizeRichText(input.description) : null,
      industry: input.industry ?? null,
      websiteUrl: input.websiteUrl ?? null,
      logoUrl: input.logoUrl ?? null,
      headquartersCity: input.headquartersCity ?? null,
      headquartersCountry: input.headquartersCountry,
    });
  },

  async update(id: number, input: UpdateCompanyInput, actor: AuthenticatedUser): Promise<Company> {
    const existing = await this.getById(id);
    assertOwnership(existing.ownerUserId, actor);

    const updated = await companyRepository.update(id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description ? sanitizeRichText(input.description) : null }
        : {}),
      ...(input.industry !== undefined ? { industry: input.industry } : {}),
      ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
      ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
      ...(input.headquartersCity !== undefined ? { headquartersCity: input.headquartersCity } : {}),
      ...(input.headquartersCountry !== undefined
        ? { headquartersCountry: input.headquartersCountry }
        : {}),
    });

    if (!updated) {
      throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');
    }
    await jobSyncService.syncCompanyJobs(id);
    return updated;
  },

  async remove(id: number, actor: AuthenticatedUser): Promise<void> {
    const existing = await this.getById(id);
    assertOwnership(existing.ownerUserId, actor);

    const jobIds = await jobRepository.listIdsByCompany(id);
    const deleted = await companyRepository.deleteById(id);
    if (!deleted) {
      throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');
    }
    await jobSyncService.removeJobsByIds(jobIds);
  },
};
