// Builds the extension into dist/chromium and packs it into one zip. Another folder can be named after the
// script, to build it a second time and compare.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { build } from 'esbuild';
import { zip } from './build/zip.mjs';

const HERE = 'packages/extension';
const DIST = process.argv[2] ?? `${HERE}/dist`;
const OUT = `${DIST}/chromium`;
const PAGES = ['panel', 'report', 'library'];

const { version } = JSON.parse(await readFile(`${HERE}/package.json`, 'utf8'));

const page = (name) =>
  [
    '<!doctype html>',
    '<html lang="en-IN">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>Straight Audit</title>',
    '<link rel="icon" href="icons/32.png">',
    `<link rel="stylesheet" href="${name}.css">`,
    '</head>',
    '<body>',
    '<div id="root"></div>',
    `<script src="${name}.js"></script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');

/** The viewer that goes into each saved pack. A page of the extension may not fetch, not even its own files. */
const viewer = async () => {
  const read = (name) => readFile(`packages/ui/dist/${name}`, 'utf8');
  const [script, style, hashes] = await Promise.all(['viewer.js', 'viewer.css', 'viewer.json'].map(read));
  return JSON.stringify({ script, style, ...JSON.parse(hashes) });
};

const shared = {
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'chrome120',
  charset: 'ascii',
  legalComments: 'none',
  outdir: OUT,
  jsx: 'automatic',
  jsxImportSource: 'preact',
  loader: { '.woff2': 'file' },
  assetNames: 'fonts/[name]',
};

const filesIn = async (directory) => {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const path = join(entry.parentPath, entry.name);
        return { name: relative(directory, path).replaceAll('\\', '/'), data: await readFile(path) };
      }),
  );
};

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await Promise.all([
  build({
    ...shared,
    entryPoints: { worker: `${HERE}/src/worker/main.ts`, content: `${HERE}/src/content/main.ts` },
  }),
  build({
    ...shared,
    entryPoints: Object.fromEntries(PAGES.map((name) => [name, `${HERE}/src/${name}/main.tsx`])),
    define: { VIEWER: await viewer() },
  }),
  cp(`${HERE}/public/icons`, `${OUT}/icons`, { recursive: true }),
  // The part that has to be in the page's own world.
  cp('packages/capture/dist/hook.js', `${OUT}/hook.js`),
  ...PAGES.map((name) => writeFile(`${OUT}/${name}.html`, page(name))),
]);
const manifest = JSON.parse(await readFile(`${HERE}/public/manifest.json`, 'utf8'));
await writeFile(`${OUT}/manifest.json`, `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);
await writeFile(`${DIST}/straight-audit-chromium.zip`, zip(await filesIn(OUT)));
