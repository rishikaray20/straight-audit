import type { Observation, TimerReading } from '@straight-audit/core';
import { describe, expect, test } from 'vitest';
import { makeObservation, PAGE, rupees } from '../../core/test/fixtures/index.ts';
import { agreedPath, pathIn, siteOf } from '../src/recording/address.ts';
import { frameToAsk } from '../src/recording/frame-question.ts';
import { mergeViews } from '../src/recording/merge.ts';
import { isAtPay } from '../src/recording/pay.ts';
import { addVisit, areKnown, readingsIn } from '../src/recording/readings.ts';
import type { View } from '../src/recording/state.ts';

const PAY = 'https://pay.example.com';
const DOTS = '\u2022\u2022\u2022';

describe('the address', () => {
  test.each([
    ['https://shop.example.in/bag?token=1', '/bag'],
    ['https://shop.example.in/#/bag/2?x=1', '/#/bag/2'],
    ['https://shop.example.in/#!/bag', '/#/bag'],
    ['https://shop.example.in/bag#sizes', '/bag'],
  ])('%s is kept as %s', (address, path) => {
    expect(pathIn(address)).toBe(path);
  });

  test.each([
    ['/bag', '/bag'],
    [`/orders/${DOTS}/bill`, '/orders/meenakshi/bill'],
    [`/${DOTS}/orders/${DOTS}`, '/meenakshi/orders/7'],
    [`/u/${DOTS}/x/${DOTS}/end`, '/u/one/x/two/end'],
    ['/long\u2026', '/long/way/round'],
    [`/after/${DOTS}`, '/after/Zebra%20Quilt'],
    [`/a kurta/${DOTS}`, '/a%20kurta/Zebra%2520Quilt'],
    ['/a%20kurta', '/a%20kurta'],
  ])('%s fits %s and is kept', (claimed, real) => {
    expect(agreedPath(claimed, `https://shop.example.in${real}`)).toBe(claimed);
  });

  test.each([
    ['/bag', '/payment'],
    [`/orders/${DOTS}/bill`, '/orders/meenakshi'],
    [`/a/${DOTS}/b/${DOTS}/c`, '/a/one/two/c'],
    [`/x/${DOTS}`, '/orders/meenakshi'],
    [`/ab${DOTS}bc`, '/abc'],
  ])('%s does not fit %s, so no word of either is kept', (claimed, real) => {
    expect(agreedPath(claimed, `https://shop.example.in${real}`)).toBe(`/${DOTS}`);
  });

  test.each([
    [undefined, null],
    ['', null],
    ['chrome://settings', null],
    ['file:///tmp/page.html', null],
    ['https://chromewebstore.google.com/detail/x', null],
    ['https://chrome.google.com/webstore/detail/x', null],
    ['http://localhost:4600/bag', 'http://localhost:4600'],
  ])('of %s has the site %s', (address, site) => {
    expect(siteOf(address)).toBe(site);
  });
});

const control = (id: string, kind: Observation['controls'][number]['kind'], text: string, w = 200) => ({
  ...{ id, kind, text, group: 'g', fontPx: 16, contrast: 7, inView: true, origin: PAGE },
  rect: { x: 0, y: 0, w, h: 44 },
});

describe('far enough', () => {
  const at = (stage: Observation['stage'], ...controls: Observation['controls']) =>
    isAtPay(makeObservation(0, stage, { controls }));
  test('is when the largest button pays', () => {
    expect(at('payment', control('o1.c1', 'pay', 'Pay \u20b91,328'), control('o1.c2', 'next', 'Back', 80))).toBe(true);
    expect(at('payment', control('o1.c1', 'pay', 'Pay later', 80), control('o1.c2', 'next', 'Go on'))).toBe(false);
    expect(at('payment', control('o1.c1', 'pay', 'Pay', 0))).toBe(false);
    expect(at('payment')).toBe(false);
  });
  test('is not yet in a bag that says "Place order", and is in one that says "Pay"', () => {
    expect(at('cart', control('o1.c1', 'pay', 'Place order'))).toBe(false);
    expect(at('cart', control('o1.c1', 'pay', 'Pay now'))).toBe(true);
    expect(at('address', control('o1.c1', 'pay', 'Place order'))).toBe(true);
  });
});

describe('frames of other companies', () => {
  const frame = { origin: PAY, rect: { x: 300, y: 100, w: 400, h: 500 }, covers: 28, readable: false };
  const view = (number: number, observation: Observation, origin = 'https://shop.example.in'): View => ({
    ...{ frame: number, document: `d${number}`, origin, nth: 1, observation, isOld: false },
  });
  const nothing = { origins: ['https://shop.example.in'], refused: [] };

  test.each([
    ['one that covers a tenth or more', [frame], nothing, 'cart', [], PAY],
    ['none, when it is small', [{ ...frame, covers: 9 }], nothing, 'cart', [], null],
    ['none, when it was allowed', [frame], { origins: [PAY], refused: [] }, 'cart', [], null],
    ['none, when it was refused', [frame], { origins: [], refused: [PAY] }, 'cart', [], null],
    ['none, when it can be read', [{ ...frame, readable: true }], nothing, 'cart', [], null],
    ['none, when it has no site', [{ ...frame, origin: 'null' }], nothing, 'cart', [], null],
    ['none, when it came with a product page', [frame], nothing, 'product', [PAY], null],
    ['one that came after the product page was there', [frame], nothing, 'product', [], PAY],
  ] as const)('%s', (_, frames, known, stage, early, asked) => {
    const observation = makeObservation(0, stage, { frames: [...frames] });
    expect(frameToAsk(observation, { origins: [...known.origins], refused: [...known.refused] }, early)).toBe(asked);
  });

  test('a checkout in a frame becomes one step with the page around it', () => {
    const page = makeObservation(0, 'cart', {
      frames: [frame],
      rows: [
        { label: 'Total', amount: rupees(1299), rect: { x: 10, y: 10, w: 200, h: 40 } },
        { label: 'Covered', amount: rupees(5), rect: { x: 320, y: 200, w: 100, h: 40 } },
      ],
    });
    const inside = makeObservation(0, 'payment', {
      rows: [
        { label: 'Total', amount: rupees(1328), rect: { x: 10, y: 20, w: 200, h: 40 } },
        { label: 'Convenience fee', amount: rupees(29), rect: { x: 10, y: 60, w: 200, h: 40 } },
      ],
      dialogs: [
        {
          ...{ id: 'o1.d1', text: 'Keep it?', attempt: 1, open: true, modal: true, closable: true },
          ...{ rect: { x: 0, y: 0, w: 100, h: 100 }, covers: 5, origin: PAGE, controls: ['o1.c1'] },
        },
      ] as unknown as Observation['dialogs'],
      controls: [{ ...control('o1.c1', 'pay', 'Pay'), group: 'o1.d1' }],
      frames: [{ ...frame, origin: 'https://bank.example.com', rect: { x: 5, y: 5, w: 50, h: 50 } }],
    });
    const merged = mergeViews([view(0, page), view(4, inside, PAY)]);
    expect(merged?.stage).toBe('payment');
    expect(merged?.rows.map(({ id, label, rect }) => [id, label, rect.x, rect.y])).toEqual([
      ['o1.r1', 'Total', 10, 10],
      ['o1.r2', 'Total', 310, 120],
      ['o1.r3', 'Convenience fee', 310, 160],
    ]);
    expect(merged?.rows[1]?.group).toBe('f4:bill');
    expect(merged?.controls[0]).toMatchObject({ id: 'o1.c1', group: 'o1.d1', rect: { x: 300, y: 100 } });
    expect(merged?.dialogs[0]?.controls).toEqual(['o1.c1']);
    expect(merged?.frames).toMatchObject([
      { origin: PAY, readable: true },
      { origin: 'https://bank.example.com', readable: false, rect: { x: 305, y: 105 } },
    ]);
  });

  test('a small frame does not change what kind of step this is, and only what both looked for was looked for', () => {
    const page = makeObservation(0, 'cart', { frames: [{ ...frame, covers: 3 }] });
    const inside = makeObservation(0, 'payment', { ran: ['rows', 'controls'] });
    const merged = mergeViews([view(4, inside, PAY), view(0, page)]);
    expect(merged?.stage).toBe('cart');
    expect(merged?.ran).toEqual(['rows', 'controls']);
  });

  test('a frame inside a frame is put in place after the one around it', () => {
    const bank = 'https://bank.example.com';
    const page = makeObservation(0, 'cart', { frames: [frame] });
    const deep = { origin: bank, rect: { x: 20, y: 30, w: 300, h: 300 }, covers: 40, readable: false };
    const inside = makeObservation(0, 'payment', { frames: [deep] });
    const deepest = makeObservation(0, 'otp', {
      rows: [{ label: 'Total', amount: rupees(1), rect: { x: 1, y: 2, w: 3, h: 4 } }],
    });
    const merged = mergeViews([view(9, deepest, bank), view(0, page), view(4, inside, PAY)]);
    expect(merged?.stage).toBe('otp');
    expect(merged?.rows[0]?.rect).toEqual({ x: 321, y: 132, w: 3, h: 4 });
  });

  test('a frame that is gone from the page is left out, and without the page there is nothing', () => {
    const inside = view(4, makeObservation(0, 'payment'), PAY);
    expect(mergeViews([view(0, makeObservation(0, 'cart')), inside])?.stage).toBe('cart');
    expect(mergeViews([inside])).toBeNull();
  });
});

describe('countdowns', () => {
  const timer = (text: string, remainingMs: number) => ({ id: 'o1.t1', text, remainingMs, origin: PAGE });
  const page = (seq: number, text: string, left: number) =>
    makeObservation(seq, 'product', {
      path: '/product',
      timers: [timer(text, left)],
      offer: { title: 'Kurta', price: rupees(1299), inStock: true },
    });
  const none = { readings: [], loads: [] };

  test('are read once for each load of a page', () => {
    const first = readingsIn(page(0, 'Ends in 09:58', 598_000), 'd1', none);
    expect(first.readings).toMatchObject([
      { id: 't1', timer: 'Ends in #:#', condition: 'first-visit', remainingMs: 598_000, price: rupees(1299) },
    ]);
    const same = readingsIn(page(1, 'Ends in 09:40', 580_000), 'd1', first);
    expect(same.readings).toHaveLength(1);
    const again = readingsIn(page(2, 'Ends in 09:59', 599_000), 'd2', same);
    expect(again.readings).toMatchObject([{ condition: 'first-visit' }, { id: 't2', condition: 'reload' }]);
  });

  const reading = (input: Partial<TimerReading>): TimerReading => ({
    ...{ id: 't1', timer: 'Ends in #:#', condition: 'first-visit', path: '/product', visit: 'v1', shiftMs: 0 },
    ...{ seenAt: '2026-12-23T10:00:00.000Z', remainingMs: 600_000, text: 'Ends in 10:00', origin: PAGE },
    ...input,
  });

  test('of a later visit follow the ones before, with the day told by the clock in India', () => {
    const sameDay = reading({ visit: 'v2', seenAt: '2026-12-23T18:29:00.000Z' });
    const nextDay = reading({ visit: 'v3', seenAt: '2026-12-23T18:31:00.000Z' });
    expect(addVisit([reading({})], [sameDay, nextDay]).map(({ id, condition }) => [id, condition])).toEqual([
      ['t1', 'first-visit'],
      ['t2', 'first-visit'],
      ['t3', 'another-day'],
    ]);
    expect(areKnown([reading({})], [sameDay])).toBe(true);
    expect(areKnown([reading({})], [reading({ path: '/other' })])).toBe(false);
  });
});
