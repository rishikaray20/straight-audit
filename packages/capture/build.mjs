import { build } from 'esbuild';

// page.js is the whole collector for the runner and the demo. hook.js is only the attribution hook.
await build({
  entryPoints: ['packages/capture/src/page.ts', 'packages/capture/src/hook.ts'],
  outdir: 'packages/capture/dist',
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'chrome120',
  charset: 'ascii',
  legalComments: 'none',
});
