import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { say } from '@straight-audit/core/copy';
import { defineConfig, type Plugin } from 'vite';
import { BASE, PAGES, pageFor, robots, sitemap, webManifest } from './plugin/pages.ts';
import { pagePolicy } from './plugin/policy.ts';
import { fillPage } from './plugin/template.ts';
import { fewerWords } from './plugin/words.ts';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** Files that other parts of the project make. Until they exist, the page does without them. */
const OPTIONAL: Readonly<Record<string, string>> = {
  sample: 'public/sample/pack.html',
  panel: 'public/shots/panel.webp',
};
const present = (name: string) => existsSync(here(OPTIONAL[name] ?? 'missing'));

const pages = (): Plugin => ({
  name: 'site-pages',
  transformIndexHtml: {
    order: 'pre',
    handler: (html, { path }) => (path.includes('/scenes/') ? html : fillPage(html, pageFor(path), present)),
  },
  generateBundle() {
    const files = {
      'sitemap.xml': sitemap(),
      'robots.txt': robots(),
      'site.webmanifest': webManifest(say('app.name'), say('site.home.description')),
    };
    for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source });
  },
});

const DECLARES_ONLY = /\/packages\/(core|ui)\/.*\.tsx?$/;
/** Core and the shared parts only declare things, so whatever a page does not use of them, and the styles
 *  that come with it, can be left out. */
export const TREESHAKE = { moduleSideEffects: (id: string) => !DECLARES_ONLY.test(id) };

/** `scenes` builds the same first page with made-up journeys, for layout tests, and the preview cards. */
export default defineConfig(({ mode }) => {
  const scenes = mode === 'scenes';
  const inputs = scenes ? ['index.html', 'scenes/cards.html'] : PAGES.map(({ file }) => file);
  return {
    root: here('.'),
    base: BASE,
    logLevel: 'warn',
    // The preview cards show the words of every page.
    plugins: scenes ? [pages(), pagePolicy()] : [pages(), pagePolicy(), fewerWords()],
    resolve: { alias: scenes ? [{ find: /^\.\/live\.ts$/, replacement: here('scenes/live.ts') }] : [] },
    build: {
      outDir: here(scenes ? 'scenes/dist' : 'dist'),
      emptyOutDir: true,
      target: ['chrome120', 'firefox130', 'safari18'],
      // The other minifier folds `font-stretch: 112%` into `font`, which browsers then ignore.
      cssMinify: 'esbuild',
      // The practice shop asks for the fonts by name, so they are never folded into the style sheet.
      assetsInlineLimit: (file: string) => (file.endsWith('.woff2') ? false : undefined),
      rollupOptions: {
        treeshake: TREESHAKE,
        input: inputs.map(here),
        output: {
          assetFileNames: ({ names }) =>
            names[0]?.endsWith('.woff2') ? 'fonts/[name][extname]' : 'assets/[name]-[hash][extname]',
        },
      },
    },
  };
});
