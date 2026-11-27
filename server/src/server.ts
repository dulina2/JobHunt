import { createApp } from './app.js';
import { env } from './config/env.js';
import { closePool } from './db/pool.js';
import { logger } from './utils/logger.js';

const app = createApp();

const server = app.listen(env.API_PORT, '127.0.0.1', () => {
  logger.info('JobHunt API server listening', {
    port: env.API_PORT,
    env: env.NODE_ENV,
  });
});

function shutdown(signal: string): void {
  logger.info('Graceful shutdown initiated', { signal });
  server.close(() => {
    void closePool()
      .then(() => {
        logger.info('HTTP server and MySQL pool closed cleanly');
        process.exit(0);
      })
      .catch((error: unknown) => {
        logger.error('Error closing MySQL pool', {
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        });
        process.exit(1);
      });
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
