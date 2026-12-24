// Plays the part of the pages: it sends what a content script would send while somebody shops.
import type { Observation, ShopperAction, Stage } from '@straight-audit/core';
import { makeObservation, rupees } from '../../core/test/fixtures/index.ts';
import type { FromDesk } from '../src/messages/from-desk.ts';
import type { Sender } from '../src/messages/sender.ts';
import type { Worker } from '../src/worker/worker.ts';
import { DESK, type FakeBrowser, SELF, SHOP, TAB } from './fake-host.ts';

type Input = Parameters<typeof makeObservation>[2];

export const bill = (total: number) => [
  { label: 'Block print kurta', amount: rupees(1299), region: 'cart-line' as const },
  ...(total > 1299 ? [{ label: 'Platform fee', amount: rupees(total - 1299) }] : []),
  { label: 'Total', amount: rupees(total) },
];
export const OFFER = { title: 'Block print kurta', price: rupees(1299), inStock: true };

export const from = (path: string, input: Partial<Sender> = {}): Sender => ({
  ...{ id: SELF.id, url: `${SHOP}${path}`, origin: SHOP, frameId: 0, documentId: `doc ${path}` },
  tab: { id: TAB, url: `${SHOP}${path}` },
  ...input,
});

export const pageAt = (stage: Stage, input: Input = {}): Observation =>
  makeObservation(0, stage, { site: 'https://claimed.example.com', ...input });

export const click = (name: string): Pick<ShopperAction, 'did' | 'target'> => ({
  did: 'click',
  target: { role: 'button', name, text: name, css: '' },
});

export const createShopper = (browser: FakeBrowser) => {
  let worker: Worker = browser.worker;
  const nths = new Map<string, number>();
  const tell = (message: FromDesk) => worker.message(message, DESK);
  const see = async (observation: Observation, sender: Partial<Sender> = {}) => {
    const source = from(observation.path, sender);
    const document = source.documentId ?? '';
    const nth = (nths.get(document) ?? 0) + 1;
    nths.set(document, nth);
    if (nth === 1) await worker.message({ is: 'hello' }, source);
    await worker.message({ is: 'seen', nth, observation }, source);
  };
  return {
    tell,
    see,
    visit: (stage: Stage, input?: Input) => see(pageAt(stage, input)),
    press: (path: string, name: string) => worker.message({ is: 'did', ...click(name) }, from(path)),
    start: () => tell({ ask: 'start', tab: TAB, window: 1, site: SHOP }),
    /** As the browser does with a worker that has nothing to do. */
    async restart() {
      worker = await browser.restart();
    },
    get worker() {
      return worker;
    },
  };
};

/** Product, bag and payment, with a fee that appears at the end. */
export const shopOnce = async (shopper: ReturnType<typeof createShopper>) => {
  await shopper.start();
  await shopper.visit('product', {
    offer: OFFER,
    rows: [{ label: OFFER.title, amount: OFFER.price, region: 'product' }],
  });
  await shopper.press('/product', 'Add to bag');
  await shopper.visit('cart', { rows: bill(1299) });
  await shopper.press('/cart', 'Go on');
  await shopper.visit('payment', { rows: bill(1328) });
};
