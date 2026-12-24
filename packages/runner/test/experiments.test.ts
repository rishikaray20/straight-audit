// The experiments on a countdown, with shoppers made by hand. The same are played in a browser in test/browser.
import type { Observation } from '@straight-audit/core';
import { makeObservation, PAGE, rupees } from '@straight-audit/core/fixtures';
import { describe, expect, test } from 'vitest';
import {
  type Follow,
  firstReadings,
  type Shopper,
  stillToPass,
  timedPages,
  tryPage,
} from '../src/timers/experiments.ts';
import type { Draft } from '../src/timers/reading.ts';

const MINUTE = 60_000;
const START = Date.parse('2026-12-23T10:00:00.000Z');

const look = (over: Partial<Observation>, left: number | null = 10 * MINUTE): Observation => ({
  ...makeObservation(0, 'product'),
  path: '/p',
  at: new Date(START).toISOString(),
  timers: left === null ? [] : [{ id: 'o1.t1', text: `Ends in ${left / MINUTE}:00`, remainingMs: left, origin: PAGE }],
  ...over,
});
const pageOf = (seen: Observation) => {
  const [page] = timedPages([{ observation: seen, played: 2 }]);
  if (!page) throw new Error('no countdown on this page');
  return page;
};

/** A shopper on a page whose countdown shows whatever `left` says. */
const shopperWith = (left: (shift: number) => number | null, over: Partial<Shopper> = {}) => {
  let shift = 0;
  const log: string[] = [];
  const shopper: Shopper = {
    look: async () => look({ visit: 'v2' }, left(shift)),
    reload: async () => void log.push('reload'),
    skip: async (ms) => {
      shift += ms;
      log.push('skip');
    },
    pass: async () => void log.push('pass'),
    shift: () => shift,
    now: () => START,
    leave: async () => void log.push('leave'),
    ...over,
  };
  return { shopper, log };
};
const conditions = (drafts: readonly Draft[]) => drafts.map(({ condition, remainingMs }) => [condition, remainingMs]);
const noWait = async () => undefined;

test('a page is tried once, at the step where its last new countdown showed up', () => {
  const second = look({}, null);
  const timers = [
    ...look({}).timers,
    { id: 'o2.t2', text: 'Bag held for 5:00', remainingMs: 5 * MINUTE, origin: PAGE },
  ];
  const pages = timedPages([
    { observation: look({}), played: 1 },
    { observation: { ...second, timers }, played: 3 },
    { observation: look({ path: '/other' }, null), played: 4 },
  ]);
  expect(pages.map(({ path, played, first }) => [path, played, first.map(({ timer }) => timer)])).toEqual([
    ['/p', 3, ['Ends in #', 'Bag held for #']],
  ]);
});

test('the price beside a countdown is the offer, or else the last amount of the bill', () => {
  const offer = { title: 'Kurta', price: rupees(999), inStock: true };
  const rows = [
    { label: 'Total', amount: rupees(1299), region: 'summary' as const },
    { label: 'MRP', amount: rupees(1999), region: 'summary' as const, struck: true },
  ];
  const priceOf = (seen: Observation) => firstReadings({ ...seen, timers: look({}).timers })[0]?.price;
  expect(priceOf({ ...look({}), offer })).toBe(rupees(999));
  expect(priceOf(makeObservation(0, 'cart', { rows }))).toBe(rupees(1299));
  expect(priceOf(makeObservation(0, 'cart'))).toBeUndefined();
});

describe('trying a page', () => {
  test('goes from a second visitor to a reload, to six hours on, to the end', async () => {
    const { shopper, log } = shopperWith((shift) => (shift < 7 * 60 * MINUTE ? 10 * MINUTE : 0));
    const drafts = await tryPage(pageOf(look({})), async () => shopper, noWait);
    expect(conditions(drafts)).toEqual([
      ['first-visit', 10 * MINUTE],
      ['fresh-profile', 10 * MINUTE],
      ['reload', 10 * MINUTE],
      ['clock-forward', 10 * MINUTE],
      ['past-zero', 10 * MINUTE],
    ]);
    expect(log).toEqual(['pass', 'reload', 'skip', 'reload', 'skip', 'leave']);
  });
  test('sends a third visitor to see the last second when six hours were too much', async () => {
    const shoppers = [
      shopperWith((shift) => (shift === 0 ? 10 * MINUTE : null)),
      shopperWith((shift) => (shift === 0 ? 10 * MINUTE : 0)),
    ];
    const drafts = await tryPage(pageOf(look({})), async () => shoppers.shift()?.shopper ?? null, noWait);
    expect(conditions(drafts).slice(3)).toEqual([
      ['clock-forward', null],
      ['past-zero', 0],
    ]);
  });
  test('writes nothing down when the steps lead somewhere else', async () => {
    const lost = shopperWith(() => null, { look: async () => look({ path: '/other' }) });
    expect(conditions(await tryPage(pageOf(look({})), async () => lost.shopper, noWait))).toHaveLength(1);
    const gone = shopperWith(() => null, { look: async () => null });
    expect(conditions(await tryPage(pageOf(look({})), async () => gone.shopper, noWait))).toHaveLength(1);
    expect(await tryPage(pageOf(look({})), async () => null, noWait)).toHaveLength(1);
  });
  test('leaves the shop even when a page breaks', async () => {
    const { shopper, log } = shopperWith(() => null, { look: () => Promise.reject(new Error('the page is gone')) });
    await expect(tryPage(pageOf(look({})), async () => shopper, noWait)).rejects.toThrow('the page is gone');
    expect(log).toEqual(['leave']);
  });
  test('asks nobody about a countdown that was already over', async () => {
    const follow: Follow = () => Promise.reject(new Error('nobody should come'));
    expect(await tryPage(pageOf(look({}, 0)), follow, noWait)).toHaveLength(1);
  });
});

test('time that has already gone by is not waited for again', () => {
  const [draft] = firstReadings(look({}));
  if (!draft) throw new Error('no countdown was read');
  expect(stillToPass([draft], START + 3000)).toBe(4000);
  expect(stillToPass([draft], START + MINUTE)).toBe(0);
  expect(stillToPass([{ ...draft, text: 'Ends in 5 hours' }], START)).toBe(0);
});
