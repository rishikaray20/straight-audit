// Builds the scripts for the page from their sources, so that a test never runs an old build.
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import type { Kit } from '../src/audit/kit.ts';

const bundle = (path: string): string => {
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(new URL(path, import.meta.url))],
    ...{ bundle: true, write: false, format: 'iife', target: 'chrome120', charset: 'ascii' },
  });
  return outputFiles[0]?.text ?? '';
};

export const buildKit = (): Kit => ({
  collector: bundle('../../capture/src/page.ts'),
  helper: bundle('../src/page/helper.ts'),
  painter: bundle('../src/page/painter.ts'),
});
