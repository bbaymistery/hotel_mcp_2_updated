import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // DB tests may hit a remote test database (~300 ms per round trip).
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // DB test files share one test database and resetDb() truncates every table: run files one at a time.
    fileParallelism: false,
  },
});
