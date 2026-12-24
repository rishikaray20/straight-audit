// The report, the library and the thread in the panel, as far as they can be tried without a browser.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { askWorker, openLibrary, openReport } from '../src/desk/ask.ts';
import { packName, saveFile } from '../src/desk/save.ts';
import { readView } from '../src/library/shelf-view.ts';
import { createStops } from '../src/panel/journey.ts';
import { packPage } from '../src/report/packing.ts';
import { openBook } from '../src/store/shelf.ts';
import { createFakeBrowser, type FakeBrowser, SELF, SHOP } from './fake-host.ts';
import { createShopper, shopOnce } from './shopper.ts';

let browser: FakeBrowser;
let shopper: ReturnType<typeof createShopper>;
beforeEach(() => {
  browser = createFakeBrowser();
  shopper = createShopper(browser);
});
afterEach(() => vi.unstubAllGlobals());

const totals = (stops: readonly { readonly total: number | null }[]) => stops.map(({ total }) => total);

describe('the thread in the panel', () => {
  test('follows the price while the shopper goes on, and is worked out only when something is new', async () => {
    const steps = vi.spyOn(browser.host.shelf, 'steps');
    const stopsFor = createStops(browser.host.shelf);
    expect(await stopsFor(null, null)).toEqual([]);
    await shopper.start();
    expect(await stopsFor(await browser.session.read('recording'), null)).toEqual([]);
    await shopOnce(shopper);
    const recording = await browser.session.read('recording');
    expect(totals(await stopsFor(recording, null))).toEqual([129_900, 129_900, 132_800]);
    await stopsFor(recording, null);
    expect(steps).toHaveBeenCalledOnce();
    await shopper.tell({ ask: 'finish' });
    const ended = await stopsFor(null, await browser.session.read('outcome'));
    expect(totals(ended)).toEqual([129_900, 129_900, 132_800]);
  });
});

test('the library shows each book with its thread, and how much room all of them take', async () => {
  await shopOnce(shopper);
  await shopper.tell({ ask: 'finish' });
  const view = await readView(browser.host.shelf);
  expect(view.journeys).toMatchObject([{ site: SHOP, found: 1, stops: [{}, {}, {}] }]);
  expect(view.bytesUsed).toBeGreaterThan(1000);
  const gone = await readView({ ...browser.host.shelf, pack: async () => null });
  expect(gone.journeys).toMatchObject([{ stops: [] }]);
});

test('a tied pack is one page with its viewer inside', async () => {
  await shopOnce(shopper);
  await shopper.tell({ ask: 'finish' });
  const [cover] = await browser.host.shelf.covers();
  const pack = await openBook(browser.host.shelf, cover?.id ?? '');
  if (!pack) throw new Error('There is no book.');
  const hash = `${'A'.repeat(43)}=`;
  const viewer = { script: 'draw()', style: 'p{}', scriptHash: hash, styleHash: hash };
  const page = packPage(pack, SHOP, viewer);
  expect(page).toContain('draw()');
  expect(page).toContain('What happened at shop.example.in');
  expect(page).toContain(pack.seal);
});

test('files are saved through a link, under a name that says what and when', () => {
  vi.useFakeTimers();
  const link = { href: '', download: '', click: vi.fn() };
  const revoke = vi.spyOn(URL, 'revokeObjectURL');
  const name = packName(SHOP, '2026-12-23T10:00:00.000Z');
  expect(name).toBe('straight-audit-shop.example.in-2026-12-23.html');
  expect(packName('http://localhost:4600', '2026-12-23')).toBe('straight-audit-localhost-4600-2026-12-23.html');
  expect(packName('nowhere / at all', '2026-12-23')).toBe('straight-audit-nowhere-at-all-2026-12-23.html');
  saveFile({ createElement: () => link } as unknown as Document, name, 'text/html', '<p>');
  expect(link).toMatchObject({ download: name, href: expect.stringMatching(/^blob:/) });
  expect(link.click).toHaveBeenCalledOnce();
  vi.runAllTimers();
  expect(revoke).toHaveBeenCalledWith(link.href);
  vi.useRealTimers();
});

test('the pages reach the worker and each other through the browser', async () => {
  const sendMessage = vi.fn(async () => ({ ok: true }));
  const create = vi.fn(async () => ({}));
  vi.stubGlobal('chrome', {
    runtime: { sendMessage, getURL: (path: string) => SELF.root + path },
    tabs: { create },
  });
  await askWorker({ ask: 'finish' });
  expect(sendMessage).toHaveBeenCalledWith({ ask: 'finish' });
  await openReport('j-a');
  await openLibrary();
  expect(create.mock.calls).toEqual([[{ url: `${SELF.root}report.html#j-a` }], [{ url: `${SELF.root}library.html` }]]);
});
