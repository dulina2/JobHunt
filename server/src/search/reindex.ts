import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { logger } from '../utils/logger.js';
import { closeElasticsearchClient, getJobsIndexName } from './esClient.js';
import { jobSyncService } from './jobSync.service.js';

async function runReindex(): Promise<void> {
  if (!env.ELASTICSEARCH_ENABLED) {
    logger.warn('ELASTICSEARCH_ENABLED is false; aborting reindex');
    return;
  }

  const recreate = process.argv.includes('--recreate');
  const index = getJobsIndexName();

  logger.info('Starting Elasticsearch job reindex', {
    node: env.ELASTICSEARCH_NODE,
    index,
    recreate,
  });

  const result = await jobSyncService.reindexAllJobs({ recreate, batchSize: 100 });
  logger.info('Elasticsearch job reindex completed', {
    index,
    indexed: result.indexed,
    errors: result.errors,
  });

  if (result.errors > 0) {
    process.exitCode = 1;
  }
}

runReindex()
  .catch((err) => {
    logger.error('Elasticsearch reindex failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.allSettled([pool.end(), closeElasticsearchClient()]);
  });
