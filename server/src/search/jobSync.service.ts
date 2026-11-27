import { env } from '../config/env.js';
import { jobRepository } from '../repositories/job.repository.js';
import type { Job } from '../types/jobs.js';
import {
  getEsClient,
  getJobsIndexName,
  isEsTemporarilyUnavailable,
  logEsFallback,
  markEsAvailable,
} from './esClient.js';
import { JOBS_INDEX_MAPPINGS, JOBS_INDEX_SETTINGS, mapJobToEsDocument } from './jobIndex.js';

let indexInitialized = false;

export const jobSyncService = {
  async ensureJobsIndex(recreate = false): Promise<boolean> {
    if (!env.ELASTICSEARCH_ENABLED) {
      return false;
    }
    const client = getEsClient();
    const index = getJobsIndexName();

    const exists = await client.indices.exists({ index });
    if (exists && recreate) {
      await client.indices.delete({ index });
      indexInitialized = false;
    }

    if (!exists || recreate) {
      await client.indices.create({
        index,
        settings: JOBS_INDEX_SETTINGS,
        mappings: JOBS_INDEX_MAPPINGS,
      });
    }

    indexInitialized = true;
    return true;
  },

  async indexJob(job: Job): Promise<boolean> {
    if (!env.ELASTICSEARCH_ENABLED || isEsTemporarilyUnavailable()) {
      return false;
    }
    try {
      if (!indexInitialized) {
        await this.ensureJobsIndex(false);
      }

      const client = getEsClient();
      const index = getJobsIndexName();
      if (job.status === 'removed') {
        return this.removeJob(job.id);
      }

      await client.index({
        index,
        id: String(job.id),
        document: mapJobToEsDocument(job),
        refresh: 'wait_for',
      });
      markEsAvailable();
      return true;
    } catch (err) {
      logEsFallback('index-job', err);
      return false;
    }
  },

  async removeJob(jobId: number): Promise<boolean> {
    if (!env.ELASTICSEARCH_ENABLED || isEsTemporarilyUnavailable()) {
      return false;
    }
    try {
      const client = getEsClient();
      const index = getJobsIndexName();
      await client.delete(
        {
          index,
          id: String(jobId),
          refresh: 'wait_for',
        },
        { ignore: [404] },
      );
      markEsAvailable();
      return true;
    } catch (err) {
      logEsFallback('remove-job', err);
      return false;
    }
  },

  async removeJobsByIds(jobIds: number[]): Promise<number> {
    if (!env.ELASTICSEARCH_ENABLED || isEsTemporarilyUnavailable() || jobIds.length === 0) {
      return 0;
    }
    try {
      const client = getEsClient();
      const index = getJobsIndexName();
      const operations = jobIds.map((id) => ({ delete: { _index: index, _id: String(id) } }));
      const response = await client.bulk({ operations, refresh: 'wait_for' });
      markEsAvailable();
      const deletedCount = response.items.filter((item) => !item.delete?.error).length;
      return deletedCount;
    } catch (err) {
      logEsFallback('bulk-remove-jobs', err);
      return 0;
    }
  },

  async syncCompanyJobs(companyId: number): Promise<number> {
    if (!env.ELASTICSEARCH_ENABLED || isEsTemporarilyUnavailable()) {
      return 0;
    }
    try {
      const jobIds = await jobRepository.listIdsByCompany(companyId);
      if (jobIds.length === 0) {
        return 0;
      }

      if (!indexInitialized) {
        await this.ensureJobsIndex(false);
      }

      const client = getEsClient();
      const index = getJobsIndexName();
      const jobs = (await Promise.all(jobIds.map((id) => jobRepository.findById(id)))).filter(
        (j): j is Job => Boolean(j && j.status !== 'removed'),
      );

      if (jobs.length === 0) {
        return 0;
      }

      const operations = jobs.flatMap((job) => [
        { index: { _index: index, _id: String(job.id) } },
        mapJobToEsDocument(job),
      ]);

      const response = await client.bulk({ operations, refresh: 'wait_for' });
      markEsAvailable();
      return response.items.filter((item) => !item.index?.error).length;
    } catch (err) {
      logEsFallback('sync-company-jobs', err);
      return 0;
    }
  },

  async reindexAllJobs(options?: {
    recreate?: boolean;
    batchSize?: number;
  }): Promise<{ indexed: number; errors: number }> {
    const batchSize = options?.batchSize ?? 100;
    await this.ensureJobsIndex(Boolean(options?.recreate));

    const client = getEsClient();
    const index = getJobsIndexName();
    let offset = 0;
    let indexed = 0;
    let errors = 0;

    while (true) {
      const batch = await jobRepository.listJobsForIndex(batchSize, offset);
      if (batch.length === 0) {
        break;
      }

      const operations = batch.flatMap((job) => [
        { index: { _index: index, _id: String(job.id) } },
        mapJobToEsDocument(job),
      ]);

      const response = await client.bulk({ operations, refresh: false });
      for (const item of response.items) {
        if (item.index?.error) {
          errors += 1;
        } else {
          indexed += 1;
        }
      }

      if (batch.length < batchSize) {
        break;
      }
      offset += batch.length;
    }

    await client.indices.refresh({ index });
    markEsAvailable();
    return { indexed, errors };
  },
};
