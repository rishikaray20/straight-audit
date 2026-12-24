// The content script with a pretend page and a pretend watcher. What it does in a real page is tested there.
import type { TypedValues, WatchOptions } from '@straight-audit/capture';
import type { ShopperAction } from '@straight-audit/core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { makeObservation } from '../../core/test/fixtures/index.ts';
import { follow, type Reader } from '../src/content/follow.ts';
import { closedFrames, nameFrames, reportsForItself } from '../src/content/frames.ts';
import { createHiddenWords } from '../src/content/hidden.ts';
import { createShadowOf } from '../src/content/shadow.ts';
import type { FromPage } from '../src/messages/from-page.ts';
import type { Measured, Orders, ToPage } from '../src/messages/to-page.ts';
import { PAY } from './fake-host.ts';

type Win = Reader['win'];
const SITE = 'https://shop.example.in';
const [ONE, TWO, THREE] = ['1111111111111111', '2222222222222222', '3333333333333333'] as const;
const ORDERS: Orders = {
  ...{ seq: 2, visit: 'j-a', key: '0'.repeat(32), digests: [ONE], touched: ['Gift wrap'] },
  actions: [],
};

const hiddenIn = (options: WatchOptions | undefined) => [
  ...((options?.typed as TypedValues | undefined)?.carried?.digests ?? []),
];

const createPage = (orders: () => Orders | null) => {
  const events = new Map<string, (event: { persisted: boolean }) => Promise<void>>();
  const win = {
    ...{ scrollX: 0, scrollY: 0, innerWidth: 1000, innerHeight: 700, devicePixelRatio: 2, document: {} },
    location: { origin: SITE },
    addEventListener: (name: string, heard: (event: { persisted: boolean }) => Promise<void>) =>
      events.set(name, heard),
  };
  const sent: FromPage[] = [];
  const watcher = { look: vi.fn(), privateAreas: () => [], elementOf: () => null, stop: vi.fn() };
  const page: { options?: WatchOptions; answer?: (request: ToPage) => Measured | null } = {};
  const reader: Reader = {
    win: win as unknown as Win,
    attribution: {} as Reader['attribution'],
    attributionIn: () => undefined,
    watch: (options) => {
      page.options = options;
      return watcher as unknown as ReturnType<Reader['watch']>;
    },
    shadowOf: () => null,
    framesIn: () => [],
    send: async (message) => {
      sent.push(message);
      return message.is === 'hello' ? orders() : null;
    },
    listen: (answer) => {
      page.answer = answer;
    },
  };
  return { win, events, sent, watcher, page, reader };
};

describe('the content script', () => {
  test('does nothing on a page that is not recorded', async () => {
    const { reader, page, sent } = createPage(() => null);
    await follow(reader);
    expect(page.options).toBeUndefined();
    expect(sent).toEqual([{ is: 'hello' }]);
  });

  test('is quiet when the extension is gone', async () => {
    const { reader, page } = createPage(() => null);
    await follow({ ...reader, send: () => Promise.reject(new Error('Extension context invalidated.')) });
    expect(page.options).toBeUndefined();
  });

  test('takes the recording further and passes on what is seen and done', async () => {
    const { reader, page, sent } = createPage(() => ORDERS);
    await follow(reader);
    expect(page.options).toMatchObject({ seq: 2, visit: 'j-a', host: 'extension', touched: ['Gift wrap'] });
    const observation = makeObservation(2, 'cart');
    page.options?.report(observation);
    const target = { role: 'button', name: 'Go on', text: 'Go on', css: '' };
    const action: ShopperAction = { id: 'o3.a1', at: '2026-12-23T10:00:00.000Z', did: 'click', target };
    page.options?.onAction?.(action);
    page.options?.onAction?.({ ...action, did: 'choose', about: 'M' });
    expect(sent.slice(1)).toEqual([
      { is: 'seen', nth: 1, observation },
      { is: 'did', did: 'click', target },
      { is: 'did', did: 'choose', target, about: 'M' },
    ]);
  });

  test('answers for a picture only with places that fit the last report', async () => {
    const { reader, page, win } = createPage(() => ORDERS);
    await follow(reader);
    expect(page.answer?.({ do: 'measure' })).toMatchObject({ nth: 0, still: false });
    page.options?.report(makeObservation(2, 'cart'));
    expect(page.answer?.({ do: 'measure' })).toEqual({
      ...{ nth: 1, still: true, areas: [], frames: [], view: { w: 1000, h: 700 }, scale: 2 },
    });
    win.scrollY = 40;
    expect(page.answer?.({ do: 'measure' })).toMatchObject({ still: false });
  });

  test.each([
    ['is zoomed in by two fingers', { scale: 2, offsetLeft: 0, offsetTop: 0 }, false],
    ['is moved while it is zoomed', { scale: 1, offsetLeft: 0, offsetTop: 12 }, false],
    ['is shown as it is', { scale: 1, offsetLeft: 0, offsetTop: 0 }, true],
  ])('answers for a picture only when the page %s', async (_, visualViewport, still) => {
    const { reader, page, win } = createPage(() => ORDERS);
    await follow(reader);
    page.options?.report(makeObservation(2, 'cart'));
    Object.assign(win, { visualViewport });
    expect(page.answer?.({ do: 'measure' })).toMatchObject({ still });
  });

  test('looks, hides and stops when it is told to', async () => {
    const { reader, page, watcher } = createPage(() => ORDERS);
    await follow(reader);
    page.answer?.({ do: 'look' });
    expect(watcher.look).toHaveBeenCalledOnce();
    page.answer?.({ do: 'hide', digests: [TWO] });
    expect(hiddenIn(page.options)).toEqual([TWO]);
    page.answer?.({ do: 'stop' });
    expect(watcher.stop).toHaveBeenCalledOnce();
  });

  test('asks again when the browser brings a page back, and stops if the recording is over', async () => {
    let orders: Orders | null = ORDERS;
    const { reader, page, watcher, events } = createPage(() => orders);
    await follow(reader);
    await events.get('pageshow')?.({ persisted: false });
    orders = { ...ORDERS, digests: [THREE] };
    await events.get('pageshow')?.({ persisted: true });
    expect(hiddenIn(page.options)).toEqual([THREE]);
    orders = null;
    await events.get('pageshow')?.({ persisted: true });
    expect(watcher.stop).toHaveBeenCalledOnce();
  });
});

describe('words typed elsewhere', () => {
  test('are told once, with what a field held when the page was opened', () => {
    const tell = vi.fn();
    const { typed } = createHiddenWords({ key: 'k', digests: [ONE] }, tell);
    typed.carried?.learn('shown', [TWO]);
    typed.carried?.learn('shown', [TWO]);
    typed.carried?.learn('typed', [THREE]);
    typed.carried?.learn('typed', []);
    expect(tell.mock.calls).toEqual([[[TWO]], [[THREE, TWO]], [[TWO]]]);
    expect([...(typed.carried?.digests ?? [])]).toEqual([ONE, TWO]);
  });
});

describe('frames', () => {
  const closed = () => {
    throw new Error('Blocked a frame.');
  };
  test('report for themselves unless the page around them can read them', () => {
    const top: { parent?: unknown } = {};
    top.parent = top;
    expect(reportsForItself(top as unknown as Win)).toBe(true);
    expect(reportsForItself({ parent: { document: {} } } as unknown as Win)).toBe(false);
    const other = Object.defineProperty({}, 'document', { get: closed });
    expect(reportsForItself({ parent: other } as unknown as Win)).toBe(true);
  });

  const frameTo = (src: string | null, name = '') => ({
    getBoundingClientRect: () => ({ left: 10.4, top: 20, width: 306, height: 200 }),
    getAttribute: () => src,
    ...{ contentDocument: null, name, baseURI: `${SITE}/bag` },
  });
  const PORT = { x: 14.4, y: 21, w: 301, h: 198 };
  const senderOf = (attributes: Record<string, string>) => ({
    getAttribute: (name: string) => attributes[name] ?? null,
  });
  const listed = (frames: readonly object[], senders: readonly object[] = [], port: typeof PORT | null = PORT) => {
    const doc = { querySelectorAll: (css: string) => (css === 'iframe' ? frames : senders) };
    return closedFrames(doc as unknown as Document, () => port);
  };

  test('that cannot be read are listed with the box their page is drawn in', () => {
    const blocked = Object.defineProperty(frameTo('http://['), 'contentDocument', { get: closed });
    const readable = { ...frameTo(`${PAY}/otp`), contentDocument: {} };
    expect(listed([readable, frameTo(`${PAY}/otp`), blocked])).toEqual([
      { origin: PAY, outer: { x: 10, y: 20, w: 306, h: 200 }, inner: { x: 14, y: 21, w: 301, h: 198 } },
      { origin: '', outer: { x: 10, y: 20, w: 306, h: 200 }, inner: { x: 14, y: 21, w: 301, h: 198 } },
    ]);
  });

  test('that are scaled have no room for a page, so none is ever opened there', () => {
    expect(listed([frameTo(`${PAY}/otp`)], [], null)).toMatchObject([
      { outer: { x: 10, y: 20, w: 306, h: 200 }, inner: { w: 0, h: 0 } },
    ]);
  });

  test('without an address are named by the form or the link that was sent to them', () => {
    const form = senderOf({ target: 'fast', action: `${PAY}/start` });
    const link = senderOf({ target: 'help', href: 'https://help.example.in/faq' });
    const frames = [frameTo(null, 'fast'), frameTo('', 'help'), frameTo('about:blank', 'fast'), frameTo(null, 'none')];
    expect(listed([...frames, frameTo(null)], [form, link]).map(({ origin }) => origin)).toEqual([
      ...[PAY, 'https://help.example.in', PAY, '', ''],
    ]);
  });

  test('that cannot be read are never said to be of the site itself', () => {
    const rect = { x: 11, y: 20, w: 306, h: 200 };
    const note = { origin: SITE, rect, covers: 45, readable: false };
    const [found] = nameFrames([note], listed([frameTo(null, 'f')], [senderOf({ target: 'f', action: PAY })]), SITE);
    expect(found).toEqual({ ...note, origin: PAY });
    expect(nameFrames([note], [], SITE)).toEqual([{ ...note, origin: 'unknown' }]);
    const others = [
      { ...note, readable: true },
      { ...note, origin: PAY },
    ];
    expect(nameFrames(others, [], SITE)).toEqual(others);
  });
});

describe('a closed part of a page', () => {
  const partOf = (localName: string, textContent: string) =>
    ({ localName, textContent, childElementCount: 0 }) as unknown as Element;
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  const browserThat = (answer: () => unknown) => {
    const openOrClosedShadowRoot = vi.fn(answer);
    vi.stubGlobal('chrome', { dom: { openOrClosedShadowRoot } });
    return openOrClosedShadowRoot;
  };

  test('is opened by the browser for an extension', () => {
    const root = {};
    browserThat(() => root);
    expect(createShadowOf(() => 0)(partOf('div', ' '))).toBe(root);
  });

  test('is left for others to judge when the browser gives no answer', () => {
    vi.stubGlobal('chrome', {});
    expect(createShadowOf(() => 0)(partOf('otp-box', ''))).toBeUndefined();
  });

  test('is asked for at every look, but not twice in a moment for a part with words in it', () => {
    let now = 1000;
    const asked = browserThat(() => null);
    const shadowOf = createShadowOf(() => now);
    const [bare, own, words] = [partOf('div', ''), partOf('otp-box', 'Code'), partOf('p', 'Loading')];
    for (const part of [bare, own, words, bare, own, words]) expect(shadowOf(part)).toBeNull();
    expect(asked).toHaveBeenCalledTimes(5);
    now += 500;
    shadowOf(words);
    expect(asked).toHaveBeenCalledTimes(6);
  });
});
