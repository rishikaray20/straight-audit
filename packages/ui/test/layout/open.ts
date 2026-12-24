// Builds the views into one page and opens it. Used by the layout check and by the end-to-end tests.
import type { Browser, Page } from '@playwright/test';
import { build } from 'esbuild';
import type { Harness } from './page.tsx';

declare global {
  // Set by page.tsx inside the browser.
  var harness: Harness;
}

export interface Built {
  readonly script: string;
  readonly style: string;
}

export const buildViews = async (): Promise<Built> => {
  const { outputFiles } = await build({
    entryPoints: ['packages/ui/test/layout/page.tsx'],
    outdir: 'layout',
    bundle: true,
    write: false,
    format: 'iife',
    target: 'chrome120',
    jsx: 'automatic',
    jsxImportSource: 'preact',
    loader: { '.woff2': 'dataurl' },
  });
  const read = (ending: string) => outputFiles.find(({ path }) => path.endsWith(ending))?.text ?? '';
  return { script: read('.js'), style: read('.css') };
};

export interface Opened {
  readonly page: Page;
  /** What went wrong in the page since this was last emptied. */
  readonly errors: string[];
}

/** A page with nothing moving in it, and all its fonts loaded. */
export const openViews = async (browser: Browser, { script, style }: Built): Promise<Opened> => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setContent('<!doctype html><html lang="en"><title>Layout</title><body></body></html>');
  await page.addStyleTag({ content: style });
  await page.addScriptTag({ content: script });
  await page.evaluate(() => {
    harness.draw('report-rich');
    return document.fonts.ready.then(() => undefined);
  });
  return { page, errors };
};
