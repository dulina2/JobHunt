import mysql, { type Pool, type PoolConnection } from 'mysql2/promise';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Runtime MySQL 8 connection pool using the least-privilege `MYSQL_USER`.
 * `multipleStatements` is explicitly disabled to block stacked-query SQL injection.
 */
export const pool: Pool = mysql.createPool({
  host: env.MYSQL_HOST,
  port: env.MYSQL_PORT,
  database: env.MYSQL_DATABASE,
  user: env.MYSQL_USER,
  password: env.MYSQL_PASSWORD,
  connectionLimit: env.MYSQL_CONNECTION_LIMIT,
  connectTimeout: 3000,
  waitForConnections: true,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  charset: 'utf8mb4',
  timezone: 'Z',
  supportBigNumbers: true,
  namedPlaceholders: false,
  multipleStatements: false,
});

/**
 * Executes a callback inside an ACID MySQL transaction with automatic commit/rollback.
 */
export async function withTransaction<T>(
  callback: (connection: PoolConnection) => Promise<T>,
): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Lightweight readiness probe for MySQL connectivity.
 */
export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch (error) {
    logger.warn('MySQL readiness check failed', {
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });
    return false;
  }
}

let dbAvailableCache: { available: boolean; checkedAt: number } | null = null;
const CACHE_TTL_MS = 5000;

/**
 * Cached check for MySQL availability. Probes every 5s if down.
 */
export async function isDbAvailable(): Promise<boolean> {
  const now = Date.now();
  if (dbAvailableCache && now - dbAvailableCache.checkedAt < CACHE_TTL_MS) {
    return dbAvailableCache.available;
  }
  try {
    await pool.query('SELECT 1');
    dbAvailableCache = { available: true, checkedAt: now };
    return true;
  } catch {
    dbAvailableCache = { available: false, checkedAt: now };
    return false;
  }
}

export function markDbUnavailable(): void {
  dbAvailableCache = { available: false, checkedAt: Date.now() };
}

const DB_CONN_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  'PROTOCOL_CONNECTION_LOST',
  'ER_CON_COUNT_ERROR',
]);

export function isDbConnectionError(err: unknown, depth = 0): boolean {
  if (!err || typeof err !== 'object' || depth > 3) return false;
  const record = err as { code?: unknown; errors?: unknown; cause?: unknown };
  if (typeof record.code === 'string' && DB_CONN_ERROR_CODES.has(record.code)) {
    return true;
  }
  if (Array.isArray(record.errors)) {
    for (const nested of record.errors) {
      if (isDbConnectionError(nested, depth + 1)) return true;
    }
  }
  if (record.cause && isDbConnectionError(record.cause, depth + 1)) {
    return true;
  }
  return false;
}

/**
 * Gracefully drains the MySQL connection pool during server shutdown.
 */
export async function closePool(): Promise<void> {
  await pool.end();
}
