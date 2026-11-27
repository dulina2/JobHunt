import { env } from '../config/env.js';
import { checkDatabaseHealth } from '../db/pool.js';
import { checkElasticsearchHealth } from '../search/esClient.js';

export interface HealthReport {
  status: 'ok' | 'degraded';
  service: string;
  environment: string;
  timestamp: string;
  dependencies?: {
    mysql: 'connected' | 'unavailable';
    elasticsearch: 'connected' | 'unavailable' | 'disabled';
  };
}

export function getHealthReport(): HealthReport {
  return {
    status: 'ok',
    service: 'jobhunt-api',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  };
}

export async function getReadinessReport(): Promise<HealthReport> {
  const [mysqlOk, esOk] = await Promise.all([checkDatabaseHealth(), checkElasticsearchHealth()]);
  return {
    status: mysqlOk ? 'ok' : 'degraded',
    service: 'jobhunt-api',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    dependencies: {
      mysql: mysqlOk ? 'connected' : 'unavailable',
      elasticsearch: !env.ELASTICSEARCH_ENABLED ? 'disabled' : esOk ? 'connected' : 'unavailable',
    },
  };
}
