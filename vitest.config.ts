import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['server/src/**/*.test.ts'],
    environment: 'node',
    // Tests share one Neon test branch and mutate rows (imports), so run
    // files serially.
    fileParallelism: false,
    globalSetup: ['./server/test/global-setup.ts'],
    hookTimeout: 120_000,
    testTimeout: 60_000,
  },
});