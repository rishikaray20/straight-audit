import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// Pure packages run in Node. Packages that measure real layout run in Chromium, because a
// simulated DOM has no geometry and would make those tests meaningless.
const IN_NODE = ['core', 'runner', 'lab', 'extension', 'site'];
const IN_BROWSER = ['capture', 'ui'];
const floor = (percent: number) => ({ lines: percent, branches: percent, functions: percent, statements: percent });

const include = (name: string) => [`packages/${name}/test/**/*.test.{ts,tsx}`];

export default defineConfig({
  test: {
    projects: [
      ...IN_NODE.map((name) => ({ test: { name, include: include(name), environment: 'node' as const } })),
      { test: { name: 'scripts', include: ['test/**/*.test.ts'], environment: 'node' as const } },
      ...IN_BROWSER.map((name) => ({
        oxc: { jsx: { runtime: 'automatic' as const, importSource: 'preact' } },
        test: {
          name,
          include: include(name),
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser: 'chromium' as const, viewport: { width: 1366, height: 768 } }],
          },
        },
      })),
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary'],
      include: ['packages/*/src/**/*.{ts,tsx}'],
      exclude: ['**/*.d.ts', '**/index.ts'],
      thresholds: {
        'packages/core/src/**': floor(95),
        ...Object.fromEntries(
          [...IN_NODE, ...IN_BROWSER]
            .filter((name) => name !== 'core')
            .map((name) => [`packages/${name}/src/**`, floor(80)]),
        ),
      },
    },
  },
});
