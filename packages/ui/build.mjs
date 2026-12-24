// Builds the viewer that goes inside each pack file: one script, one style sheet with its fonts in it,
// and the hashes of both, which are the only code a pack's own policy lets run.
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const OUT = 'packages/ui/dist';

const { outputFiles } = await build({
  entryPoints: { viewer: 'packages/ui/src/viewer/main.tsx' },
  outdir: OUT,
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: 'chrome120',
  jsx: 'automatic',
  jsxImportSource: 'preact',
  loader: { '.woff2': 'dataurl' },
  legalComments: 'none',
});

const textOf = (ending) => {
  const file = outputFiles.find(({ path }) => path.endsWith(ending));
  if (!file) throw new Error(`the viewer has no ${ending} file`);
  // A line break at the end is easy to lose when a file is copied, and the hash would no longer match.
  return file.text.trimEnd();
};
const hashOf = (text) => createHash('sha256').update(text, 'utf8').digest('base64');

const script = textOf('.js');
const style = textOf('.css');
if (/<\/script|<!--/i.test(script)) throw new Error('the viewer script would end its own element');
if (/<\/style/i.test(style)) throw new Error('the viewer style would end its own element');

await mkdir(OUT, { recursive: true });
await Promise.all([
  writeFile(`${OUT}/viewer.js`, script),
  writeFile(`${OUT}/viewer.css`, style),
  writeFile(
    `${OUT}/viewer.json`,
    `${JSON.stringify({ scriptHash: hashOf(script), styleHash: hashOf(style) }, null, 2)}\n`,
  ),
]);
