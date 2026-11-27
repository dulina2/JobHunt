import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { jobRepository } from '../src/repositories/job.repository.js';
import * as esClientModule from '../src/search/esClient.js';
import { computeDistanceKm, mapJobToEsDocument } from '../src/search/jobIndex.js';
import * as esSearchModule from '../src/search/jobSearch.es.js';
import { buildJobSearchRequest } from '../src/search/jobSearch.es.js';
import type { Job, JobSearchResult } from '../src/types/jobs.js';

const sampleJob: Job = {
  id: 42,
  companyId: 7,
  postedByUserId: 2,
  title: 'Senior TypeScript & Vue Engineer',
  slug: 'senior-typescript-vue-engineer-42',
  description: '<p>Build <strong>scalable</strong> fintech APIs &amp; Vue 3 dashboards.</p>',
  jobType: 'full_time',
  workMode: 'hybrid',
  experienceLevel: 'senior',
  salaryMin: 400000,
  salaryMax: 600000,
  salaryCurrency: 'LKR',
  locationAddress: 'Galle Road, Colombo 03',
  city: 'Colombo',
  country: 'Sri Lanka',
  latitude: 6.9102,
  longitude: 79.8498,
  status: 'open',
  postedAt: '2026-11-20T09:00:00.000Z',
  expiresAt: null,
  createdAt: '2026-11-20T09:00:00.000Z',
  updatedAt: '2026-11-20T09:00:00.000Z',
  company: {
    id: 7,
    name: 'LankaFinTech Labs',
    slug: 'lankafintech-labs',
    logoUrl: null,
    isVerified: true,
  },
  skills: [
    { id: 1, name: 'TypeScript', slug: 'typescript' },
    { id: 2, name: 'Vue.js', slug: 'vuejs' },
  ],
};

describe('Elasticsearch 8 Index Mapping, Query Builder & Fallback', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    esClientModule.markEsAvailable();
    env.ELASTICSEARCH_ENABLED = false;
  });

  it('transforms MySQL jobs to ES documents with stripped HTML, geo_point, and skill facet keys', () => {
    const doc = mapJobToEsDocument(sampleJob);
    expect(doc.descriptionText).toBe('Build scalable fintech APIs & Vue 3 dashboards.');
    expect(doc.salaryMaxEffective).toBe(600000);
    expect(doc.location).toEqual({ lat: 6.9102, lon: 79.8498 });
    expect(doc.skillFacetKeys).toEqual(['typescript::TypeScript', 'vuejs::Vue.js']);

    const remoteNoCoords = mapJobToEsDocument({
      ...sampleJob,
      latitude: null,
      longitude: null,
    });
    expect(remoteNoCoords.location).toBeUndefined();

    const dist = computeDistanceKm(6.9271, 79.8612, 6.9102, 79.8498);
    expect(dist).toBeTypeOf('number');
    expect(dist).toBeLessThan(5);
  });

  it('builds ES bool query with filters, geo_distance, synonyms/fuzzy multi_match, and aggregations', () => {
    const req = buildJobSearchRequest('jobhunt_jobs', {
      q: 'ts',
      lat: 6.9271,
      lng: 79.8612,
      radiusKm: 25,
      jobType: ['full_time'],
      workMode: ['hybrid', 'remote'],
      experienceLevel: ['senior'],
      skills: ['typescript'],
      salaryMin: 300000,
      postedWithin: '7d',
      sort: 'relevance',
      page: 2,
      limit: 12,
    });

    expect(req.index).toBe('jobhunt_jobs');
    expect(req.from).toBe(12);
    expect(req.size).toBe(12);
    expect(req.aggs).toHaveProperty('jobTypes');
    expect(req.aggs).toHaveProperty('workModes');
    expect(req.aggs).toHaveProperty('experienceLevels');
    expect(req.aggs).toHaveProperty('skills');

    const boolQuery = req.query?.bool;
    expect(boolQuery?.filter).toEqual(
      expect.arrayContaining([
        { term: { status: 'open' } },
        { terms: { jobType: ['full_time'] } },
        { terms: { workMode: ['hybrid', 'remote'] } },
        {
          geo_distance: {
            distance: '25km',
            location: { lat: 6.9271, lon: 79.8612 },
          },
        },
      ]),
    );
    expect(boolQuery?.must).toHaveLength(1);
    expect(req.sort).toEqual(['_score', { postedAt: 'desc' }, { id: 'desc' }]);
  });

  it('uses Elasticsearch when enabled and gracefully falls back to MySQL when ES fails', async () => {
    const app = createApp();
    env.ELASTICSEARCH_ENABLED = true;

    const esResult: JobSearchResult = {
      items: [{ ...sampleJob, distanceKm: 2.3 }],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
      facets: {
        jobTypes: [{ value: 'full_time', count: 1 }],
        workModes: [{ value: 'hybrid', count: 1 }],
        experienceLevels: [{ value: 'senior', count: 1 }],
        skills: [{ value: 'typescript', label: 'TypeScript', count: 1 }],
      },
    };

    const esSpy = vi.spyOn(esSearchModule, 'searchJobsEs').mockResolvedValueOnce(esResult);
    const mysqlSpy = vi.spyOn(jobRepository, 'searchJobs').mockResolvedValue(esResult);

    const esRes = await request(app).get('/api/v1/jobs/search?q=ts&sort=relevance');
    expect(esRes.status).toBe(200);
    expect(esRes.body.data.items[0].id).toBe(42);
    expect(esSpy).toHaveBeenCalledTimes(1);
    expect(mysqlSpy).not.toHaveBeenCalled();

    // Now simulate Elasticsearch connection outage -> falls back to MySQL without throwing 500
    esSpy.mockRejectedValueOnce(new Error('connect ECONNREFUSED 127.0.0.1:9200'));
    const fallbackRes = await request(app).get('/api/v1/jobs/search?q=ts');
    expect(fallbackRes.status).toBe(200);
    expect(mysqlSpy).toHaveBeenCalledTimes(1);
  });

  it('serves /api/v1/jobs/suggest with validation and Elasticsearch/MySQL fallback', async () => {
    const app = createApp();

    const badRes = await request(app).get('/api/v1/jobs/suggest');
    expect(badRes.status).toBe(400);

    env.ELASTICSEARCH_ENABLED = true;
    const suggestEsSpy = vi
      .spyOn(esSearchModule, 'suggestJobsEs')
      .mockResolvedValueOnce([{ text: 'TypeScript', kind: 'skill' }]);

    const okRes = await request(app).get('/api/v1/jobs/suggest?q=type&limit=5');
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.items).toEqual([{ text: 'TypeScript', kind: 'skill' }]);
    expect(suggestEsSpy).toHaveBeenCalledWith('type', 5);

    suggestEsSpy.mockRejectedValueOnce(new Error('ES offline'));
    const mysqlSuggestSpy = vi
      .spyOn(jobRepository, 'suggestJobs')
      .mockResolvedValueOnce([{ text: 'TypeScript', kind: 'skill' }]);

    const fallbackSuggestRes = await request(app).get('/api/v1/jobs/suggest?q=type');
    expect(fallbackSuggestRes.status).toBe(200);
    expect(mysqlSuggestSpy).toHaveBeenCalledWith('type', 6);
  });

  it('serves /api/v1/jobs/map-pins with geo validation and ES/MySQL fallback', async () => {
    const app = createApp();

    const unpairedRes = await request(app).get('/api/v1/jobs/map-pins?lat=6.9271');
    expect(unpairedRes.status).toBe(400);

    env.ELASTICSEARCH_ENABLED = true;
    const samplePin = {
      id: 42,
      title: 'Senior TypeScript & Vue Engineer',
      companyName: 'LankaFinTech Labs',
      isVerified: true,
      jobType: 'full_time' as const,
      workMode: 'hybrid' as const,
      experienceLevel: 'senior' as const,
      salaryMin: 400000,
      salaryMax: 600000,
      salaryCurrency: 'LKR',
      city: 'Colombo',
      country: 'Sri Lanka',
      latitude: 6.9102,
      longitude: 79.8498,
      distanceKm: 2.3,
      postedAt: '2026-11-20T09:00:00.000Z',
      skills: ['TypeScript', 'Vue.js'],
    };

    const esPinsSpy = vi
      .spyOn(esSearchModule, 'searchMapPinsEs')
      .mockResolvedValueOnce([samplePin]);

    const okRes = await request(app).get(
      '/api/v1/jobs/map-pins?lat=6.9271&lng=79.8612&radiusKm=25',
    );
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.items).toHaveLength(1);
    expect(esPinsSpy).toHaveBeenCalledTimes(1);

    esPinsSpy.mockRejectedValueOnce(new Error('ES offline'));
    const mysqlPinsSpy = vi
      .spyOn(jobRepository, 'searchMapPins')
      .mockResolvedValueOnce([samplePin]);

    const fallbackRes = await request(app).get('/api/v1/jobs/map-pins?city=Colombo');
    expect(fallbackRes.status).toBe(200);
    expect(mysqlPinsSpy).toHaveBeenCalledTimes(1);
  });
});
