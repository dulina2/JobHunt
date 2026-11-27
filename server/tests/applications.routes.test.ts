import fs from 'fs';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { applicationRepository } from '../src/repositories/application.repository.js';
import { authRepository, type UserRecord } from '../src/repositories/auth.repository.js';
import { jobRepository } from '../src/repositories/job.repository.js';
import { savedJobRepository } from '../src/repositories/savedJob.repository.js';
import type { ApplicationItem } from '../src/types/applications.js';
import type { Job } from '../src/types/jobs.js';
import { resolveConfinedResumePath } from '../src/utils/resumeStorage.js';
import { signAccessToken } from '../src/utils/tokens.js';

function makeToken(id: number, role: 'seeker' | 'employer' | 'admin') {
  return signAccessToken({
    id,
    email: `${role}${id}@jobhunt.lk`,
    role,
  });
}

const mockUsers: Record<number, UserRecord> = {
  2: {
    id: 2,
    email: 'employer2@jobhunt.lk',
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
  5: {
    id: 5,
    email: 'seeker5@jobhunt.lk',
    passwordHash: null,
    fullName: 'Seeker Five',
    role: 'seeker',
    avatarUrl: null,
    isActive: true,
    failedLoginAttempts: 0,
    lockedUntil: null,
    deletedAt: null,
    createdAt: new Date(),
  },
  6: {
    id: 6,
    email: 'seeker6@jobhunt.lk',
    passwordHash: null,
    fullName: 'Seeker Six',
    role: 'seeker',
    avatarUrl: null,
    isActive: true,
    failedLoginAttempts: 0,
    lockedUntil: null,
    deletedAt: null,
    createdAt: new Date(),
  },
};

const sampleJob: Job = {
  id: 1,
  companyId: 1,
  postedByUserId: 2,
  title: 'Full-Stack Vue & Node Engineer',
  slug: 'lankafintech-full-stack-1',
  description: '<p>Build web applications</p>',
  jobType: 'full_time',
  workMode: 'hybrid',
  experienceLevel: 'mid',
  salaryMin: 350000,
  salaryMax: 480000,
  salaryCurrency: 'LKR',
  locationAddress: 'Colombo 03',
  city: 'Colombo',
  country: 'Sri Lanka',
  latitude: 6.9102,
  longitude: 79.8498,
  status: 'open',
  postedAt: new Date().toISOString(),
  expiresAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  company: {
    id: 1,
    name: 'LankaFinTech Labs',
    slug: 'lankafintech-labs',
    logoUrl: null,
    isVerified: true,
  },
  skills: [{ id: 1, name: 'TypeScript', slug: 'typescript' }],
};

const sampleApplication: ApplicationItem = {
  id: 10,
  jobId: 1,
  userId: 5,
  status: 'applied',
  coverLetter: 'Excited to apply.',
  hasResume: true,
  resumeOriginalName: 'cv.pdf',
  resumeMimeType: 'application/pdf',
  resumeSizeBytes: 128,
  seekerNotes: 'Initial application',
  appliedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  job: {
    id: 1,
    companyId: 1,
    title: sampleJob.title,
    slug: sampleJob.slug,
    jobType: sampleJob.jobType,
    workMode: sampleJob.workMode,
    experienceLevel: sampleJob.experienceLevel,
    salaryMin: sampleJob.salaryMin,
    salaryMax: sampleJob.salaryMax,
    salaryCurrency: sampleJob.salaryCurrency,
    city: sampleJob.city,
    country: sampleJob.country,
    status: 'open',
    postedAt: sampleJob.postedAt,
    company: sampleJob.company,
  },
  events: [
    {
      id: 1,
      applicationId: 10,
      actorUserId: 5,
      actorName: 'seeker 5',
      fromStatus: null,
      toStatus: 'applied',
      note: 'Submitted application via JobHunt',
      createdAt: new Date().toISOString(),
    },
  ],
};

describe('Phase 5 Applications, Resume Upload & Saved Jobs API', () => {
  beforeEach(() => {
    vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id) => {
      return mockUsers[id] ?? null;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects traversal keys in resume storage path resolution', () => {
    expect(() => resolveConfinedResumePath('../../etc/passwd')).toThrow();
    expect(() => resolveConfinedResumePath('not-a-uuid.pdf')).toThrow();
    const valid = resolveConfinedResumePath('123e4567-e89b-42d3-a456-426614174000.pdf');
    expect(valid).toContain('123e4567-e89b-42d3-a456-426614174000.pdf');
  });

  it('enforces authentication, seeker ownership, and magic-byte PDF validation on applications', async () => {
    const app = createApp();
    const seeker5Token = makeToken(5, 'seeker');
    const seeker6Token = makeToken(6, 'seeker');
    const employerToken = makeToken(2, 'employer');

    // Unauthenticated blocked
    const unauth = await request(app).get('/api/v1/applications');
    expect(unauth.status).toBe(401);

    // Employer cannot access seeker tracker endpoint
    const employerAttempt = await request(app)
      .get('/api/v1/applications')
      .set('Authorization', `Bearer ${employerToken}`);
    expect(employerAttempt.status).toBe(403);

    // Seeker 6 cannot view or mutate Seeker 5's application
    vi.spyOn(applicationRepository, 'findById').mockResolvedValue(sampleApplication);
    const foreignGet = await request(app)
      .get('/api/v1/applications/10')
      .set('Authorization', `Bearer ${seeker6Token}`);
    expect(foreignGet.status).toBe(403);

    const foreignPatch = await request(app)
      .patch('/api/v1/applications/10')
      .set('Authorization', `Bearer ${seeker6Token}`)
      .send({ status: 'interview' });
    expect(foreignPatch.status).toBe(403);

    // Reject disguised executable uploaded as resume.pdf
    vi.spyOn(jobRepository, 'findById').mockResolvedValue(sampleJob);
    vi.spyOn(applicationRepository, 'findByUserAndJob').mockResolvedValue(null);

    const fakePdfRes = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${seeker5Token}`)
      .field('jobId', '1')
      .field('status', 'applied')
      .attach('resume', Buffer.from('MZ\x90\x00not-a-pdf'), {
        filename: 'malware.pdf',
        contentType: 'application/pdf',
      });
    expect(fakePdfRes.status).toBe(400);
    expect(fakePdfRes.body.error.code).toBe('UNSUPPORTED_RESUME_TYPE');

    // Accept genuine %PDF- signature and record application
    let savedStorageKey: string | null = null;
    const createSpy = vi
      .spyOn(applicationRepository, 'createWithEvent')
      .mockImplementation(async (params) => {
        savedStorageKey = params.resumeStorageKey;
        return {
          ...sampleApplication,
          resumeOriginalName: params.resumeOriginalName,
        };
      });

    const validPdfRes = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${seeker5Token}`)
      .field('jobId', '1')
      .field('status', 'applied')
      .field('coverLetter', 'Excited to apply.')
      .attach('resume', Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n'), {
        filename: '../cv.pdf',
        contentType: 'application/pdf',
      });

    expect(validPdfRes.status).toBe(201);
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(validPdfRes.body.data.application.resumeOriginalName).toBe('cv.pdf');

    // Clean up temporary test resume file from disk
    if (savedStorageKey) {
      const target = resolveConfinedResumePath(savedStorageKey);
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }
  });

  it('supports updating Kanban stage and saving/unsaving jobs', async () => {
    const app = createApp();
    const seeker5Token = makeToken(5, 'seeker');

    vi.spyOn(applicationRepository, 'findById').mockResolvedValue(sampleApplication);
    vi.spyOn(applicationRepository, 'updateBySeeker').mockResolvedValue({
      ...sampleApplication,
      status: 'interview',
    });

    const patchRes = await request(app)
      .patch('/api/v1/applications/10')
      .set('Authorization', `Bearer ${seeker5Token}`)
      .send({ status: 'interview', note: 'Phone screen passed' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.application.status).toBe('interview');

    vi.spyOn(jobRepository, 'findById').mockResolvedValue(sampleJob);
    const saveSpy = vi.spyOn(savedJobRepository, 'save').mockResolvedValue();
    const unsaveSpy = vi.spyOn(savedJobRepository, 'unsave').mockResolvedValue(true);

    const putSave = await request(app)
      .put('/api/v1/saved-jobs/1')
      .set('Authorization', `Bearer ${seeker5Token}`);
    expect(putSave.status).toBe(200);
    expect(saveSpy).toHaveBeenCalledWith(5, 1);

    const delSave = await request(app)
      .delete('/api/v1/saved-jobs/1')
      .set('Authorization', `Bearer ${seeker5Token}`);
    expect(delSave.status).toBe(200);
    expect(unsaveSpy).toHaveBeenCalledWith(5, 1);
  });
});
