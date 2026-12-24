// Follows the shopper through one page and tells the worker what was seen. It reads and never acts: nothing
// here presses, types or changes anything.

import type { Attribution, ShadowOf, Watcher, WatchOptions } from '@straight-audit/capture';
import type { Observation } from '@straight-audit/core';
import type { FromPage } from '../messages/from-page.ts';
import type { Measured, Orders, ToPage } from '../messages/to-page.ts';
import { nameFrames } from './frames.ts';
import { createHiddenWords } from './hidden.ts';

type Win = Window & typeof globalThis;

export interface Reader {
  readonly win: Win;
  readonly attribution: Attribution;
  readonly attributionIn: (win: Win) => Attribution | undefined;
  readonly watch: (options: WatchOptions) => Watcher;
  readonly shadowOf: ShadowOf;
  readonly framesIn: (doc: Document) => Measured['frames'];
  readonly send: (message: FromPage) => Promise<unknown>;
  /** Hears the worker's requests and gives it the answer. */
  readonly listen: (answer: (request: ToPage) => Measured | null) => void;
}

/** The worker may be gone for good, when the extension was updated or removed. The page must not notice. */
const createTell =
  ({ send }: Reader) =>
  (message: FromPage): void => {
    send(message).catch(() => undefined);
  };

const placeOf = ({ scrollX, scrollY, innerWidth, innerHeight }: Win) =>
  [scrollX, scrollY, innerWidth, innerHeight].join();

/** Zoomed in by two fingers, the screen shows a larger part of the page, and no place on the page would fit. */
const isWholeView = ({ visualViewport: view }: Win): boolean =>
  !view || (view.scale === 1 && view.offsetLeft === 0 && view.offsetTop === 0);

const watchPage = (reader: Reader, orders: Orders) => {
  const { win, attribution, attributionIn, shadowOf, watch, framesIn } = reader;
  const tell = createTell(reader);
  const hidden = createHiddenWords(orders, (digests) => tell({ is: 'typed', digests }));
  let nth = 0;
  let place = '';
  const watcher = watch({
    ...{ win, attribution, attributionIn, shadowOf, host: 'extension', typed: hidden.typed },
    ...{ seq: orders.seq, visit: orders.visit, actions: orders.actions, touched: orders.touched },
    report(seen: Observation) {
      nth += 1;
      place = placeOf(win);
      const frames = nameFrames(seen.frames, framesIn(win.document), win.location.origin);
      tell({ is: 'seen', nth, observation: { ...seen, frames: [...frames] } });
    },
    onAction: ({ did, target, about }) => tell({ is: 'did', did, target, ...(about !== undefined && { about }) }),
  });
  const measure = (): Measured => ({
    nth,
    still: place === placeOf(win) && isWholeView(win),
    areas: watcher.privateAreas(),
    frames: framesIn(win.document),
    view: { w: win.innerWidth, h: win.innerHeight },
    scale: win.devicePixelRatio,
  });
  return { watcher, hidden, measure };
};

/** Asks whether this page is being recorded, and follows it when it is. */
export const follow = async (reader: Reader): Promise<void> => {
  const ask = async () => (await reader.send({ is: 'hello' }).catch(() => null)) as Orders | null;
  const orders = await ask();
  if (!orders) return;
  const { watcher, hidden, measure } = watchPage(reader, orders);
  reader.listen((request) => {
    if (request.do === 'measure') return measure();
    if (request.do === 'look') watcher.look();
    else if (request.do === 'hide') hidden.learn(request.digests);
    else watcher.stop();
    return null;
  });
  // A page the browser brings back as it was left does not know what was typed since.
  reader.win.addEventListener('pageshow', async ({ persisted }) => {
    if (!persisted) return;
    const news = await ask();
    if (news) hidden.learn(news.digests);
    else watcher.stop();
  });
};
