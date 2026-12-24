// Builds the scripts the runner puts into a page, and the bundle the Action runs. The bundle is committed, so
// it must come out the same on every machine: no absolute path, no time and no name of the machine in it.
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { build } from 'esbuild';

const PAGE = 'packages/runner/dist';
const ACTION = 'action/dist';

await build({
  entryPoints: ['packages/runner/src/page/helper.ts', 'packages/runner/src/page/painter.ts'],
  outdir: PAGE,
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'chrome120',
  charset: 'ascii',
  legalComments: 'none',
});

await rm(ACTION, { recursive: true, force: true });
await mkdir(ACTION, { recursive: true });
await build({
  entryPoints: { main: 'packages/runner/src/action.ts' },
  outdir: ACTION,
  outExtension: { '.js': '.mjs' },
  bundle: true,
  // The browser driver is installed at its pinned version, next to the browser it belongs to.
  external: ['playwright'],
  platform: 'node',
  format: 'esm',
  target: 'node22',
  charset: 'ascii',
  legalComments: 'none',
});

const PARTS = [
  ['packages/capture/dist/page.js', 'page.js'],
  [`${PAGE}/helper.js`, 'helper.js'],
  [`${PAGE}/painter.js`, 'painter.js'],
  ['packages/ui/dist/viewer.js', 'viewer.js'],
  ['packages/ui/dist/viewer.css', 'viewer.css'],
  ['packages/ui/dist/viewer.json', 'viewer.json'],
];
for (const [from, to] of PARTS) await copyFile(from, `${ACTION}/${to}`);
