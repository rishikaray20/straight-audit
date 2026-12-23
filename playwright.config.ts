import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'packages/*/e2e/**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  workers: 2,
  timeout: 45_000,
  reporter: [['list']],
  use: { channel: 'chromium', trace: 'retain-on-failure' },
  projects: ['capture', 'extension', 'runner', 'site', 'ui'].map((name) => ({
    name,
    testMatch: `packages/${name}/e2e/**/*.spec.ts`,
  })),
});
