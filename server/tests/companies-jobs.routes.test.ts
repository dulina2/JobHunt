import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { authRepository, type UserRecord } from '../src/repositories/auth.repository.js';
import { companyRepository } from '../src/repositories/company.repository.js';
import { jobRepository } from '../src/repositories/job.repository.js';
import type { Company, Job } from '../src/types/jobs.js';
import { signAccessToken } from '../src/utils/tokens.js';

describe('Companies & Jobs API Integration (/api/v1/companies & /api/v1/jobs)', () => {
  const companies = new Map<number, Company>();
  const jobs = new Map<number, Job>();
  let nextCompanyId = 1;
  let nextJobId = 1;

  const employer1Token = signAccessToken({ id: 10, email: 'emp1@test.lk', role: 'employer' });
  const employer2Token = signAccessToken({ id: 11, email: 'emp2@test.lk', role: 'employer' });
  const seekerToken = signAccessToken({ id: 12, email: 'seeker@test.lk', role: 'seeker' });

  const mockUsers: Record<number, UserRecord> = {
    10: {
      id: 10,
      email: 'emp1@test.lk',
      passwordHash: null,
      fullName: 'Employer One',
      role: 'employer',
      avatarUrl: null,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      deletedAt: null,
      createdAt: new Date(),
    },
    11: {
      id: 11,
      email: 'emp2@test.lk',
      passwordHash: null,
      fullName: 'Employer Two',
      role: 'employer',
      avatarUrl: null,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      deletedAt: null,
      createdAt: new Date(),
    },
    12: {
      id: 12,
      email: 'seeker@test.lk',
      passwordHash: null,
      fullName: 'Seeker One',
      role: 'seeker',
      avatarUrl: null,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      deletedAt: null,
      createdAt: new Date(),
    },
  };

  beforeEach(() => {
    companies.clear();
    jobs.clear();
    nextCompanyId = 1;
    nextJobId = 1;

    vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id) => {
      return mockUsers[id] ?? null;
    });

    vi.spyOn(companyRepository, 'listCompanies').mockImplementation(async (page, limit) => {
      const all = Array.from(companies.values());
      const start = (page - 1) * limit;
      return {
        items: all.slice(start, start + limit),
        pagination: {
          page,
          limit,
          total: all.length,
          totalPages: Math.max(1, Math.ceil(all.length / limit)),
        },
      };
    });

    vi.spyOn(companyRepository, 'listByOwner').mockImplementation(async (ownerId) => {
      return Array.from(companies.values()).filter((c) => c.ownerUserId === ownerId);
    });

    vi.spyOn(companyRepository, 'findById').mockImplementation(async (id) => {
      return companies.get(id) ?? null;
    });

    vi.spyOn(companyRepository, 'create').mockImplementation(async (params) => {
      const now = new Date().toISOString();
      const company: Company = {
        id: nextCompanyId++,
        ownerUserId: params.ownerUserId,
        name: params.name,
        slug: params.slug,
        description: params.description,
        industry: params.industry,
        websiteUrl: params.websiteUrl,
        logoUrl: params.logoUrl,
        headquartersCity: params.headquartersCity,
        headquartersCountry: params.headquartersCountry,
        isVerified: false,
        createdAt: now,
        updatedAt: now,
      };
      companies.set(company.id, company);
      return company;
    });

    vi.spyOn(companyRepository, 'update').mockImplementation(async (id, fields) => {
      const existing = companies.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...fields, updatedAt: new Date().toISOString() };
      companies.set(id, updated);
      return updated;
    });

    vi.spyOn(companyRepository, 'deleteById').mockImplementation(async (id) => {
      return companies.delete(id);
    });

    vi.spyOn(jobRepository, 'listPublicJobs').mockImplementation(
      async ({ page, limit, companyId }) => {
        const filtered = Array.from(jobs.values()).filter(
          (j) => j.status === 'open' && (companyId === undefined || j.companyId === companyId),
        );
        const start = (page - 1) * limit;
        return {
          items: filtered.slice(start, start + limit),
          pagination: {
            page,
            limit,
            total: filtered.length,
            totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
          },
        };
      },
    );

    vi.spyOn(jobRepository, 'findById').mockImplementation(async (id) => {
      return jobs.get(id) ?? null;
    });

    vi.spyOn(jobRepository, 'create').mockImplementation(async (params) => {
      const company = companies.get(params.companyId)!;
      const now = new Date().toISOString();
      const job: Job = {
        id: nextJobId++,
        companyId: params.companyId,
        postedByUserId: params.postedByUserId,
        title: params.title,
        slug: params.slug,
        description: params.description,
        jobType: params.jobType,
        workMode: params.workMode,
        experienceLevel: params.experienceLevel,
        salaryMin: params.salaryMin,
        salaryMax: params.salaryMax,
        salaryCurrency: params.salaryCurrency,
        locationAddress: params.locationAddress,
        city: params.city,
        country: params.country,
        latitude: params.latitude,
        longitude: params.longitude,
        status: params.status,
        postedAt: now,
        expiresAt: params.expiresAt ? params.expiresAt.toISOString() : null,
        createdAt: now,
        updatedAt: now,
        company: {
          id: company.id,
          name: company.name,
          slug: company.slug,
          logoUrl: company.logoUrl,
          isVerified: company.isVerified,
        },
        skills: params.skills.map((name, idx) => ({
          id: idx + 1,
          name,
          slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        })),
      };
      jobs.set(job.id, job);
      return job;
    });

    vi.spyOn(jobRepository, 'update').mockImplementation(async (id, fields, skills) => {
      const existing = jobs.get(id);
      if (!existing) return null;
      const updated: Job = {
        ...existing,
        ...fields,
        expiresAt:
          fields.expiresAt !== undefined
            ? fields.expiresAt
              ? fields.expiresAt.toISOString()
              : null
            : existing.expiresAt,
        skills: skills
          ? skills.map((name, idx) => ({
              id: idx + 1,
              name,
              slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            }))
          : existing.skills,
        updatedAt: new Date().toISOString(),
      };
      jobs.set(id, updated);
      return updated;
    });

    vi.spyOn(jobRepository, 'deleteById').mockImplementation(async (id) => {
      return jobs.delete(id);
    });
  });

  it('enforces RBAC and ownership on company and job CRUD with pagination and XSS sanitization', async () => {
    const app = createApp();

    // 1. Seekers cannot create companies
    const seekerCompanyRes = await request(app)
      .post('/api/v1/companies')
      .set('Authorization', `Bearer ${seekerToken}`)
      .send({ name: 'Blocked Co' });
    expect(seekerCompanyRes.status).toBe(403);

    // 2. Employer 1 creates a company
    const compRes = await request(app)
      .post('/api/v1/companies')
      .set('Authorization', `Bearer ${employer1Token}`)
      .send({
        name: 'Colombo Tech Studio',
        industry: 'Software',
        websiteUrl: 'https://colombotech.example.lk',
        headquartersCity: 'Colombo',
      });
    expect(compRes.status).toBe(201);
    const companyId = compRes.body.data.company.id as number;

    // 3. Employer 2 cannot post a job under Employer 1's company
    const crossOwnerJobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employer2Token}`)
      .send({
        companyId,
        title: 'Unauthorized Job',
        description: 'Attempting to post under another employer company.',
        jobType: 'full_time',
        experienceLevel: 'mid',
        locationAddress: 'Colombo 01',
        city: 'Colombo',
        skills: ['TypeScript'],
      });
    expect(crossOwnerJobRes.status).toBe(403);

    // 4. Employer 1 creates a job with XSS payload in description -> sanitized
    const jobRes = await request(app)
      .post('/api/v1/jobs')
      .set('Authorization', `Bearer ${employer1Token}`)
      .send({
        companyId,
        title: 'Senior Vue Engineer',
        description: '<p>Build awesome UI</p><script>alert("xss")</script>',
        jobType: 'full_time',
        workMode: 'hybrid',
        experienceLevel: 'senior',
        salaryMin: 400000,
        salaryMax: 550000,
        salaryCurrency: 'LKR',
        locationAddress: 'Galle Road, Colombo 03',
        city: 'Colombo',
        country: 'Sri Lanka',
        latitude: 6.9102,
        longitude: 79.8498,
        skills: ['Vue.js', 'TypeScript'],
      });
    expect(jobRes.status).toBe(201);
    expect(jobRes.body.data.job.description).toBe('<p>Build awesome UI</p>');
    const jobId = jobRes.body.data.job.id as number;

    // 5. Public paginated list returns the job
    const listRes = await request(app).get('/api/v1/jobs?page=1&limit=10');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.pagination.total).toBe(1);

    // 6. Employer 2 cannot edit or delete Employer 1's job
    const unauthorizedPatch = await request(app)
      .patch(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${employer2Token}`)
      .send({ status: 'closed' });
    expect(unauthorizedPatch.status).toBe(403);

    // 7. Employer 1 updates job and enforces salary range cross-check
    const badSalaryPatch = await request(app)
      .patch(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${employer1Token}`)
      .send({ salaryMax: 100000 });
    expect(badSalaryPatch.status).toBe(400);

    const validPatch = await request(app)
      .patch(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${employer1Token}`)
      .send({ status: 'closed', title: 'Principal Vue Engineer' });
    expect(validPatch.status).toBe(200);
    expect(validPatch.body.data.job.title).toBe('Principal Vue Engineer');

    // 8. OpenAPI JSON endpoint works
    const openApiRes = await request(app).get('/api/v1/openapi.json');
    expect(openApiRes.status).toBe(200);
    expect(openApiRes.body.openapi).toBe('3.0.3');

    // 9. Employer 1 deletes job cleanly
    const deleteRes = await request(app)
      .delete(`/api/v1/jobs/${jobId}`)
      .set('Authorization', `Bearer ${employer1Token}`);
    expect(deleteRes.status).toBe(200);
  });
});
