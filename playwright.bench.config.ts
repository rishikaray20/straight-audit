// Checks that hold a time against a limit. A busy machine changes their answer, so they run on their own and
// not in the gate, which only looks at the work that was done.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'packages/*/bench/**/*.spec.ts',
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: { channel: 'chromium' },
});
