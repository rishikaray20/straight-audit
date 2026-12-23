import { build } from 'esbuild';

await build({
  entryPoints: ['packages/capture/src/page.ts'],
  outdir: 'packages/capture/dist',
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  legalComments: 'none',
});
