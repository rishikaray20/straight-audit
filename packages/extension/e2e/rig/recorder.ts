// A browser with the built extension in it. Nobody can press the browser's own permission question in a test,
// so a copy of the build is given the test sites from the start. Nothing else in it is changed.
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type BrowserContext, type CDPSession, chromium, expect, type Page, type Worker } from '@playwright/test';
import { drivePanel, type PanelDriver } from './panel.ts';

const BUILT = 'packages/extension/dist/chromium';
/** A made-up shop name that a test can point at the lab, for pictures that people will look at. */
export const NAMED_SHOP = 'http://kapas-lane.example.in';
const SITES = ['http://localhost/*', 'http://127.0.0.1/*', `${NAMED_SHOP}/*`];

export interface Recorder {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly id: string;
  readonly worker: Worker;
  /** Presses the toolbar button on the page's tab. The panel opens when it is not open yet. */
  readonly pressToolbar: (page?: Page) => Promise<PanelDriver>;
  /** Lets the browser stop the worker, as it does when there is nothing to do. */
  readonly stopWorker: () => Promise<void>;
  /** Everything the extension keeps, on disk and in memory. */
  readonly kept: () => Promise<Kept>;
  /** Makes the window as large as it takes for the page beside the panel to have this size. */
  readonly fitPage: (width: number, height: number) => Promise<void>;
  readonly close: () => Promise<void>;
}

export interface Kept {
  readonly tables: Record<string, unknown[]>;
  readonly session: Record<string, unknown>;
  readonly local: Record<string, unknown>;
}

const makeVariant = async (home: string) => {
  const folder = join(home, 'extension');
  await cp(BUILT, folder, { recursive: true });
  const manifest = JSON.parse(await readFile(join(folder, 'manifest.json'), 'utf8'));
  await writeFile(join(folder, 'manifest.json'), JSON.stringify({ ...manifest, host_permissions: SITES }));
  return folder;
};

const readKept = async (): Promise<Kept> => {
  const wait = <T>(request: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  const database = await wait(indexedDB.open('straight-audit'));
  const tables: Record<string, unknown[]> = {};
  for (const name of database.objectStoreNames)
    tables[name] = await wait(database.transaction(name).objectStore(name).getAll());
  database.close();
  return { tables, session: await chrome.storage.session.get(null), local: await chrome.storage.local.get(null) };
};

const targetsOf = async (browser: CDPSession) =>
  (await browser.send('Target.getTargets', { filter: [{}] })).targetInfos;

const toolbar = (browser: CDPSession, id: string) => {
  const panels = new Map<string, Promise<PanelDriver>>();
  const findPanel = async () => (await targetsOf(browser)).find(({ url }) => url.endsWith(`${id}/panel.html`));
  return async (page: Page): Promise<PanelDriver> => {
    const tab = (await targetsOf(browser)).find(({ type, url }) => type === 'tab' && url === page.url());
    if (!tab) throw new Error(`There is no tab with ${page.url()}.`);
    // Newer than the types that came with the test runner.
    const trigger = browser.send as unknown as (method: string, params: object) => Promise<void>;
    // A press in the first moment after the browser has started is lost, because the worker is not listening yet.
    await expect(async () => {
      await trigger.call(browser, 'Extensions.triggerAction', { id, targetId: tab.targetId });
      await expect.poll(findPanel, { message: 'the side panel opens', timeout: 1500 }).toBeDefined();
    }).toPass({ timeout: 10_000 });
    const { targetId } = (await findPanel()) ?? { targetId: '' };
    const driver = panels.get(targetId) ?? drivePanel(browser, targetId);
    panels.set(targetId, driver);
    return driver;
  };
};

const stopper = (context: BrowserContext, browser: CDPSession, id: string) => async () => {
  // Only a page of the extension itself can see its worker in the protocol.
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/manifest.json`);
  const session = await context.newCDPSession(page);
  await session.send('ServiceWorker.enable');
  await session.send('ServiceWorker.stopAllWorkers');
  const running = async () => (await targetsOf(browser)).filter(({ type }) => type === 'service_worker').length;
  await expect.poll(running, { message: 'the worker stops' }).toBe(0);
  await page.close();
};

const fitter = (page: Page) => async (width: number, height: number) => {
  const session = await page.context().newCDPSession(page);
  const { windowId, bounds } = await session.send('Browser.getWindowForTarget');
  const inner = () => page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  const now = await inner();
  const wanted = {
    width: (bounds.width ?? 0) + width - now.width,
    height: (bounds.height ?? 0) + height - now.height,
  };
  await session.send('Browser.setWindowBounds', { windowId, bounds: wanted });
  await expect.poll(inner, { message: 'the page has its size' }).toEqual({ width, height });
  await session.detach();
};

export interface RecorderOptions {
  readonly window?: { readonly width: number; readonly height: number };
  /** Where every request of the browser goes, to be counted. */
  readonly proxy?: string;
  /** The address that answers for the made-up shop name. */
  readonly shop?: string;
}

export const openRecorder = async ({
  window = { width: 1460, height: 900 },
  proxy,
  shop,
}: RecorderOptions = {}): Promise<Recorder> => {
  const home = await mkdtemp(join(tmpdir(), 'straight-audit-'));
  const folder = await makeVariant(home);
  const context = await chromium.launchPersistentContext(join(home, 'profile'), {
    ...{ channel: 'chromium', headless: true, viewport: null },
    // The page is as wide as the window leaves it beside the panel. A pretended width would not fit the pictures.
    args: [
      `--window-size=${window.width},${window.height}`,
      `--disable-extensions-except=${folder}`,
      `--load-extension=${folder}`,
      '--enable-unsafe-extension-debugging',
      ...(shop ? [`--host-resolver-rules=MAP ${new URL(NAMED_SHOP).host} ${new URL(shop).host}`] : []),
      // Without the second one the browser goes straight to this machine's own addresses.
      ...(proxy ? [`--proxy-server=${proxy}`, '--proxy-bypass-list=<-loopback>'] : []),
    ],
  });
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = context.pages()[0] ?? (await context.newPage());
  const owner = context.browser();
  if (!owner) throw new Error('The browser cannot be reached.');
  const browser = await owner.newBrowserCDPSession();
  const press = toolbar(browser, id);
  return {
    ...{ context, page, id, worker },
    pressToolbar: (on = page) => press(on),
    fitPage: fitter(page),
    stopWorker: stopper(context, browser, id),
    kept: () => worker.evaluate(readKept),
    close: async () => {
      await context.close();
      await rm(home, { recursive: true, force: true });
    },
  };
};
