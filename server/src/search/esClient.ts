import { Client } from '@elastic/elasticsearch';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

let clientInstance: Client | null = null;
let unavailableUntilMs = 0;

const ES_RETRY_COOLDOWN_MS = 30_000;

export function getJobsIndexName(): string {
  return `${env.ELASTICSEARCH_INDEX_PREFIX}_jobs`;
}

export function getEsClient(): Client {
  if (!clientInstance) {
    clientInstance = new Client({
      node: env.ELASTICSEARCH_NODE,
      ...(env.ELASTICSEARCH_API_KEY ? { auth: { apiKey: env.ELASTICSEARCH_API_KEY } } : {}),
      requestTimeout: 2500,
      maxRetries: 0,
    });
  }
  return clientInstance;
}

export function isEsTemporarilyUnavailable(): boolean {
  return Date.now() < unavailableUntilMs;
}

export function markEsUnavailable(): boolean {
  const wasAvailable = !isEsTemporarilyUnavailable();
  unavailableUntilMs = Date.now() + ES_RETRY_COOLDOWN_MS;
  return wasAvailable;
}

export function markEsAvailable(): void {
  unavailableUntilMs = 0;
}

function classifyEsError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('ECONNREFUSED')) return 'connection_refused';
  if (message.includes('ETIMEDOUT') || (err instanceof Error && err.name === 'TimeoutError')) {
    return 'timeout';
  }
  if (
    message.includes('ENOTFOUND') ||
    message.includes('EHOSTUNREACH') ||
    message.includes('ECONNRESET') ||
    (err instanceof Error && err.name === 'ConnectionError')
  ) {
    return 'connection_error';
  }
  return err instanceof Error ? err.name : 'unknown';
}

export function logEsFallback(operation: string, err: unknown): void {
  const enteredCooldown = markEsUnavailable();
  if (!enteredCooldown) {
    return;
  }
  logger.info('Elasticsearch unavailable; using MySQL fallback', {
    operation,
    reason: classifyEsError(err),
  });
}

export async function checkElasticsearchHealth(): Promise<boolean> {
  if (!env.ELASTICSEARCH_ENABLED) {
    return false;
  }
  try {
    await getEsClient().ping({}, { requestTimeout: 1500 });
    markEsAvailable();
    return true;
  } catch {
    markEsUnavailable();
    return false;
  }
}

export async function closeElasticsearchClient(): Promise<void> {
  if (clientInstance) {
    await clientInstance.close();
    clientInstance = null;
  }
}
