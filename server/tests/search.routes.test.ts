import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { jobRepository } from '../src/repositories/job.repository.js';
import type { JobSearchResult } from '../src/types/jobs.js';
import { jobSearchQuerySchema } from '../src/validators/job.validator.js';

describe('Job Search Validation & Endpoints (/api/v1/jobs/search)', () => {
  it('parses comma-separated multi-value filters and validates lat/lng pairing', () => {
    const parsed = jobSearchQuerySchema.safeParse({
      q: 'Vue TypeScript',
      jobType: 'full_time,contract',
      workMode: ['hybrid', 'remote'],
      skills: 'TypeScript,Vuejs',
      lat: '6.9271',
      lng: '79.8612',
      radiusKm: '25',
      sort: 'relevance',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.jobType).toEqual(['full_time', 'contract']);
      expect(parsed.data.workMode).toEqual(['hybrid', 'remote']);
      expect(parsed.data.skills).toEqual(['typescript', 'vuejs']);
    }

    const unpairedGeo = jobSearchQuerySchema.safeParse({ lat: '6.9271' });
    expect(unpairedGeo.success).toBe(false);

    const unknownParam = jobSearchQuerySchema.safeParse({ q: 'dev', dropTable: '1' });
    expect(unknownParam.success).toBe(false);
  });

  it('returns search results, facets, and similar jobs cleanly', async () => {
    const app = createApp();
    const sampleResult: JobSearchResult = {
      items: [
        {
          id: 1,
          companyId: 1,
          postedByUserId: 2,
          title: 'Senior Vue Engineer',
          slug: 'senior-vue-engineer-1',
          description: '<p>Build Vue 3 apps</p>',
          jobType: 'full_time',
          workMode: 'hybrid',
          experienceLevel: 'senior',
          salaryMin: 450000,
          salaryMax: 650000,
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
          skills: [{ id: 1, name: 'Vue.js', slug: 'vuejs' }],
          distanceKm: 1.8,
        },
      ],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
      facets: {
        jobTypes: [{ value: 'full_time', count: 1 }],
        workModes: [{ value: 'hybrid', count: 1 }],
        experienceLevels: [{ value: 'senior', count: 1 }],
        skills: [{ value: 'vuejs', label: 'Vue.js', count: 1 }],
      },
    };

    const searchSpy = vi.spyOn(jobRepository, 'searchJobs').mockResolvedValue(sampleResult);
    vi.spyOn(jobRepository, 'findById').mockResolvedValue(sampleResult.items[0]);
    vi.spyOn(jobRepository, 'findSimilarJobs').mockResolvedValue([]);

    const res = await request(app).get(
      '/api/v1/jobs/search?q=Vue&jobType=full_time&lat=6.9271&lng=79.8612&radiusKm=25',
    );
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.facets.jobTypes[0].count).toBe(1);
    expect(searchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        q: 'Vue',
        jobType: ['full_time'],
        lat: 6.9271,
        lng: 79.8612,
        radiusKm: 25,
      }),
    );

    const similarRes = await request(app).get('/api/v1/jobs/1/similar');
    expect(similarRes.status).toBe(200);
    expect(similarRes.body.data.items).toEqual([]);
  });

  it('returns 503 DATABASE_UNAVAILABLE instead of 500 when MySQL is unreachable', async () => {
    const app = createApp();
    const connErr = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:3306'), {
      code: 'ECONNREFUSED',
    });
    vi.spyOn(jobRepository, 'searchJobs').mockRejectedValue(connErr);

    const res = await request(app).get('/api/v1/jobs/search');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DATABASE_UNAVAILABLE');
  });
});
