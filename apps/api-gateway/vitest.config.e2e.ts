import { defineConfig } from 'vitest/config';

/**
 * End-to-end tests run against a live stack over HTTP (no mocks):
 *   docker compose up -d --build
 *   npm run test:e2e                      # E2E_BASE_URL defaults to http://localhost:3000/api
 */
export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
