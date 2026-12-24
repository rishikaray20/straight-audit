// A frame of another host is uncovered in a picture only as far as every place in it is known.
import type { Rect } from '@straight-audit/core';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { GUEST, labMeans } from '../../bench/lab/play-case.ts';
import { startVisit, type Visit } from '../../src/audit/visit.ts';
import { type Site, serve } from '../site.ts';
import { openTools } from './tools.ts';

const { browser, kit } = openTools();
const FRAMES = {
  '/plain': 'border:0',
  '/padded': 'border:0;padding:30px',
  '/thick': 'border:10px solid;padding:5px',
  '/small': 'border:0;transform:scale(.7);transform-origin:0 0',
  '/mirrored': 'border:0;transform:scaleX(-1)',
} as const;
let other: Site;
let shop: Site;
let visit: Visit;

beforeAll(async () => {
  other = await serve({
    '/': '<body style=margin:0><button>Continue</button><input style="position:absolute;left:200px;top:60px;width:100px;height:20px;box-sizing:border-box">',
  });
  shop = await serve(
    Object.fromEntries(
      Object.entries(FRAMES).map(([path, style]) => [
        path,
        `<body style=margin:0><p>Total ₹1,299</p><iframe width=400 height=200 style="${style}" src="${other.url}/"></iframe>`,
      ]),
    ),
  );
  const means = labMeans({ browser: browser(), kit: kit() });
  visit = await startVisit(means, {
    schema: 1,
    hosts: [shop.host, other.host],
    journeys: [],
    pauseMs: 0,
    guest: GUEST,
  });
}, 60_000);
afterAll(async () => {
  await Promise.all([visit.close(), shop.close(), other.close()]);
});

const isIn = (areas: readonly Rect[], { x, y, w, h }: Rect) =>
  areas.some((area) => area.x <= x && area.y <= y && area.x + area.w >= x + w && area.y + area.h >= y + h);

test.each([
  // The path, how far the page inside begins from the edge, if the frame is covered whole, and if it counts as read.
  ['/plain', 0, false, true],
  ['/padded', 30, false, true],
  ['/thick', 15, true, true],
  ['/small', null, true, false],
  ['/mirrored', null, true, true],
] as const)(
  '%s: its field is covered, and the whole frame when it is not placed exactly',
  async (path, edge, isWhole, isRead) => {
    const { tab } = visit;
    await tab.open(`${shop.url}${path}`);
    await tab.settle();
    const picture = await tab.picture(async () => ({ webp: '', w: 1, h: 1 }), []);
    const box = await tab.page.locator('iframe').boundingBox();
    if (!picture || !box) throw new Error('There is no picture of the page.');
    const { x, y, width: w, height: h } = box;
    expect(isIn(picture.areas, { x, y, w, h })).toBe(isWhole);
    if (edge !== null) expect(isIn(picture.areas, { x: x + edge + 200, y: y + edge + 60, w: 100, h: 20 })).toBe(true);
    const look = await tab.look({
      ...{ seq: 0, visit: 'v1', at: '2026-12-24T10:00:00.000Z' },
      typed: [],
      touched: [],
      actions: [],
    });
    expect(look.seen.frames).toMatchObject([{ origin: other.url, readable: isRead }]);
  },
);

const CLOSED =
  '<body style=margin:0><p>Total ₹1,299</p><div id=host style="position:absolute;left:100px;top:80px;width:300px;height:60px"></div>' +
  "<script>host.attachShadow({ mode: 'closed' }).innerHTML = '<label>Phone <input style=\"position:absolute;left:80px;top:10px;width:120px;height:20px\"></label>'</script>";

test('a field in a part that the page keeps closed is covered as well', async () => {
  const site = await serve({ '/': CLOSED });
  const own = await startVisit(labMeans({ browser: browser(), kit: kit() }), {
    ...{ schema: 1, hosts: [site.host], journeys: [], pauseMs: 0, guest: GUEST },
  });
  try {
    await own.tab.open(`${site.url}/`);
    await own.tab.settle();
    const picture = await own.tab.picture(async () => ({ webp: '', w: 1, h: 1 }), []);
    expect(isIn(picture?.areas ?? [], { x: 180, y: 90, w: 120, h: 20 })).toBe(true);
  } finally {
    await Promise.all([own.close(), site.close()]);
  }
});
