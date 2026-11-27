import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['server/tests/**/*.test.ts'],
    setupFiles: ['server/tests/setup.ts'],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['server/src/**/*.ts'],
      exclude: ['server/src/server.ts', 'server/src/db/seed.ts'],
    },
  },
  resolve: {
    alias: {
      '@server': path.resolve(import.meta.dirname, 'server/src'),
    },
  },
});
