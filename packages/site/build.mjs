// Builds the site, puts the practice shop beside it, and builds the test scenes from the same sources.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { withPolicy } from './plugin/policy.ts';
import { fewerWords, wordsForCollector } from './plugin/words.ts';
import { drawImages } from './scripts/images.ts';
import { TREESHAKE } from './vite.config.ts';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const SHOP = here('../lab/demo');
const COLLECTOR = here('collector/dist');

/** Capture's own collector from its own source, without the parts of core that it does not use. */
const buildCollector = () =>
  build({
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    plugins: [fewerWords(wordsForCollector())],
    build: {
      outDir: COLLECTOR,
      emptyOutDir: true,
      target: 'chrome120',
      lib: { entry: here('../capture/src/page.ts'), formats: ['iife'], name: 'collector', fileName: () => 'page.js' },
      rollupOptions: { treeshake: TREESHAKE },
    },
  });
const addShop = (dist) => {
  mkdirSync(`${dist}/shop`, { recursive: true });
  cpSync(SHOP, `${dist}/shop`, { recursive: true });
  cpSync(`${COLLECTOR}/page.js`, `${dist}/shop/page.js`);
  const page = `${dist}/shop/index.html`;
  writeFileSync(page, withPolicy(readFileSync(page, 'utf8')));
};

const configFile = here('vite.config.ts');
await Promise.all([buildCollector(), ...['production', 'scenes'].map((mode) => build({ configFile, mode }))]);
addShop(here('dist'));
addShop(here('scenes/dist'));
await drawImages(here('scenes/dist'), here('dist'));
cpSync(here('dist/icons'), here('scenes/dist/icons'), { recursive: true });
