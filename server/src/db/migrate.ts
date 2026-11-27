import fs from 'fs/promises';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface MigrationRow extends RowDataPacket {
  version: string;
}

async function runMigrations(): Promise<void> {
  const migrationsDir = path.resolve(__dirname, 'migrations');
  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  if (files.length === 0) {
    logger.info('No SQL migration files found');
    return;
  }

  // Dedicated migrator connection: only migration runner enables multipleStatements
  const connection = await mysql.createConnection({
    host: env.MYSQL_HOST,
    port: env.MYSQL_PORT,
    database: env.MYSQL_DATABASE,
    user: env.MYSQL_MIGRATOR_USER,
    password: env.MYSQL_MIGRATOR_PASSWORD,
    charset: 'utf8mb4',
    timezone: 'Z',
    multipleStatements: true,
  });

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(100) NOT NULL,
        applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (version)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [appliedRows] = await connection.query<MigrationRow[]>(
      'SELECT version FROM schema_migrations',
    );
    const applied = new Set(appliedRows.map((row) => row.version));

    for (const file of files) {
      if (applied.has(file)) {
        logger.info('Skipping already applied migration', { version: file });
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      logger.info('Applying migration', { version: file });

      await connection.query(sql);
      await connection.execute('INSERT INTO schema_migrations (version) VALUES (?)', [file]);

      logger.info('Applied migration successfully', { version: file });
    }
  } finally {
    await connection.end();
  }
}

runMigrations()
  .then(() => {
    logger.info('Database migrations complete');
    process.exit(0);
  })
  .catch((error: unknown) => {
    logger.error('Database migration failed', {
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });
    process.exit(1);
  });
