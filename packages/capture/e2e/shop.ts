// A small shop made for these tests, served from memory, and the ways its pages are watched.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { CDPSession, Page } from '@playwright/test';
import { buildSync } from 'esbuild';

export type Files = Readonly<Record<string, string>>;

export interface Shop {
  readonly url: string;
  readonly close: () => Promise<void>;
}

export const startShop = async (files: Files): Promise<Shop> => {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://shop').pathname;
    const body = files[path];
    const type = path.endsWith('.js') ? 'text/javascript' : 'text/html';
    response.writeHead(body === undefined ? 404 : 200, { 'content-type': `${type}; charset=utf-8` });
    response.end(body ?? '');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
};

/** The package as one script that sets the global `capture`, for the places the extension runs it in. */
export const captureScript = (): string =>
  buildSync({
    entryPoints: ['packages/capture/src/index.ts'],
    ...{ bundle: true, format: 'iife', globalName: 'capture', target: 'chrome120', write: false },
  }).outputFiles[0]?.text ?? '';

const WORLD = 'straight-audit-test';

/** A world of its own beside the page's, like the one a content script lives in. */
export interface SideWorld {
  readonly evaluate: <T>(expression: string) => Promise<T>;
}

/** Runs the hook in the page's world and then `source` in a world that shares only the page itself. */
export const openSideWorld = async (page: Page, source: string): Promise<SideWorld> => {
  const session: CDPSession = await page.context().newCDPSession(page);
  await session.send('Page.enable');
  const { frameTree } = await session.send('Page.getFrameTree');
  let context = 0;
  // Each frame inside the page gets such a world as well. Only the outermost one is asked.
  session.on('Runtime.executionContextCreated', ({ context: { id, name, auxData } }) => {
    if (name === WORLD && auxData?.frameId === frameTree.frame.id) context = id;
  });
  await session.send('Runtime.enable');
  await page.addInitScript({ path: 'packages/capture/dist/hook.js' });
  await session.send('Page.addScriptToEvaluateOnNewDocument', { source, worldName: WORLD });
  return {
    evaluate: async <T>(expression: string) => {
      const { result, exceptionDetails } = await session.send('Runtime.evaluate', {
        ...{ expression, contextId: context, returnByValue: true, awaitPromise: true },
      });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value as T;
    },
  };
};

/** Starts the watcher in a side world, as the extension does. */
export const LINKED_WATCH = `
globalThis.reports = [];
globalThis.watcher = capture.watch({
  win: window,
  attribution: capture.linkAttribution(window, capture.randomChannel()),
  host: 'extension', visit: 'v1', seq: 0,
  report: (one) => reports.push(one),
});`;
