// Cuts the fonts down to the characters and axes the product uses. Run by hand; the results are committed.
// The rupee sign lives in the latin-ext files of both families, so each needs two files.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import subsetFont from 'subset-font';

const OUT = 'packages/ui/src/fonts';
const LATIN = `${String.fromCharCode(...Array.from({ length: 95 }, (_, index) => 32 + index))}\u00a0\u00a9\u00d7\u2013\u2018\u2019\u201c\u201d\u2026\u2212`;
const RUPEE = '\u20b9';
const AXES = { wght: { min: 500, max: 800 }, wdth: { min: 85, max: 125 } };

const JOBS = [
  ['@fontsource-variable/anek-latin/files/anek-latin-latin-standard-normal.woff2', 'anek-latin.woff2', LATIN, AXES],
  ['@fontsource-variable/anek-latin/files/anek-latin-latin-ext-standard-normal.woff2', 'anek-rupee.woff2', RUPEE, AXES],
  [
    '@fontsource/rozha-one/files/rozha-one-latin-400-normal.woff2',
    'rozha-digits.woff2',
    '0123456789,.+-\u2212 ',
    undefined,
  ],
  ['@fontsource/rozha-one/files/rozha-one-latin-ext-400-normal.woff2', 'rozha-rupee.woff2', RUPEE, undefined],
];

mkdirSync(OUT, { recursive: true });
await Promise.all(
  JOBS.map(async ([source, name, characters, variationAxes]) => {
    const font = await subsetFont(readFileSync(`node_modules/${source}`), characters, {
      targetFormat: 'woff2',
      ...(variationAxes && { variationAxes }),
    });
    writeFileSync(`${OUT}/${name}`, font);
    console.log(`${name} ${font.length} bytes`);
  }),
);
