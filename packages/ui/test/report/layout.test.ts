// The arithmetic behind the drawings: where labels go, what is left out, and how a picture is cut.
import { assess, type Paise } from '@straight-audit/core';
import { makeJourney, makeObservation, rupees } from '@straight-audit/core/fixtures';
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { fitAmount, writeAmount } from '../../src/report/fitted-amount.tsx';
import {
  importance,
  type JourneyMark,
  type JourneyStop,
  levelsWithin,
  priceStory,
} from '../../src/report/journey-thread.ts';
import { cropAround, overlaps, planPicture } from '../../src/report/picture.ts';
import { placeRef } from '../../src/report/refs.ts';
import { showDay, showSite, showSize } from '../../src/report/show.ts';
import { fitStops, layAcross } from '../../src/report/thread-across.ts';
import { roomFor } from '../../src/report/thread-on-page.tsx';
import { purchase, richReport, shotRef } from '../fixtures/journey.ts';

const aPrice = fc.integer({ min: 0, max: 99_999_999 }).map((amount) => amount as Paise);
const aMark: fc.Arbitrary<JourneyMark> = fc.record({
  id: fc.uuid(),
  strength: fc.constantFrom('found', 'needs-eyes'),
  amount: fc.option(aPrice),
  label: fc.string({ maxLength: 40 }),
  by: fc.constant('Put there by fees.js.'),
});
const aStop: fc.Arbitrary<JourneyStop> = fc.record({
  at: fc.uuid(),
  stage: fc.constantFrom('product', 'cart', 'address', 'payment'),
  total: fc.option(aPrice),
  marks: fc.array(aMark, { maxLength: 6 }),
});
const someStops = fc.array(aStop, { minLength: 1, maxLength: 30 });
const aWidth = fc.integer({ min: 336, max: 1238 });
const marksOf = (stops: readonly { readonly marks: readonly JourneyMark[] }[]) => stops.flatMap(({ marks }) => marks);
const sum = (numbers: readonly number[]) => numbers.reduce((all, one) => all + one, 0);

describe('the thread across a page', () => {
  test('gives every label a place of its own, inside the page', async () => {
    await fc.assert(
      fc.property(someStops, aWidth, (stops, width) => {
        const drawn = layAcross(stops, roomFor(width));
        const cells = drawn.stops.flatMap(({ marks }) => marks);
        for (const [index, cell] of cells.entries()) {
          const next = cells[index + 1];
          expect(cell.left).toBeGreaterThanOrEqual(0);
          expect(cell.left + cell.width).toBeLessThanOrEqual(width);
          expect(cell.top).toBeGreaterThanOrEqual(0);
          if (next) expect(cell.left + cell.width).toBeLessThanOrEqual(next.left);
        }
      }),
    );
  });
  test('counts every label it leaves out', async () => {
    await fc.assert(
      fc.property(someStops, aWidth, (stops, width) => {
        const drawn = layAcross(stops, roomFor(width));
        const shownMarks = drawn.stops
          .flatMap(({ marks }) => marks)
          .filter(({ mark, amount, name }) => name === 'shown' && (mark.amount === null || amount !== 'none'));
        const shownStops = drawn.stops.filter(
          ({ stop, name, total }) => name === 'shown' && (stop.total === null || total === 'shown'),
        );
        const all = stops.length + sum(stops.map(({ marks }) => marks.length));
        expect(drawn.hidden).toBe(all - shownMarks.length - shownStops.length);
      }),
    );
  });
  test('leaves out what matters least', async () => {
    await fc.assert(
      fc.property(someStops, fc.integer({ min: 2, max: 20 }), (stops, most) => {
        const kept = marksOf(fitStops(stops, most));
        const gone = marksOf(stops).filter((mark) => !kept.includes(mark));
        const least = Math.min(...kept.map(importance), Number.POSITIVE_INFINITY);
        // A whole step between the first and the last may still have to go with what it holds.
        if (fitStops(stops, most).length === stops.length)
          expect(Math.max(...gone.map(importance), 0)).toBeLessThanOrEqual(least);
      }),
    );
  });
  test('has room for everything on a laptop in an ordinary journey', () => {
    const { dossier } = richReport();
    expect(dossier.purchase?.observations).toHaveLength(4);
    const stops: JourneyStop[] = [
      { at: 'o1', stage: 'product', total: 129_900 as Paise, marks: [] },
      { at: 'o2', stage: 'payment', total: 143_000 as Paise, marks: [] },
    ];
    expect(layAcross(stops, roomFor(1238)).hidden).toBe(0);
  });
});

describe('a narrow thread', () => {
  test('stays between nothing and the room there is, whichever way the price goes', async () => {
    await fc.assert(
      fc.property(fc.array(fc.option(aPrice), { minLength: 1 }), fc.integer({ min: 10, max: 60 }), (totals, room) => {
        const { start, levels } = levelsWithin(totals, room);
        for (const level of [start, ...levels]) {
          expect(level).toBeGreaterThanOrEqual(-0.001);
          expect(level).toBeLessThanOrEqual(room + 0.001);
        }
      }),
    );
  });
});

describe('the story of a price', () => {
  test('has no numbers without a bill', () => {
    expect(priceStory({ ledger: null, findings: [] })).toEqual({ first: null, last: null, added: null, scripts: 0 });
  });
  test('names scripts only when they explain all of it', () => {
    const { ledger, findings } = richReport().assessment;
    if (!ledger) throw new Error('the fixture has a ledger');
    const late = ledger.components.filter(({ advertised, chosen }) => !advertised && !chosen);
    expect(late.length).toBeGreaterThan(0);
    expect(priceStory({ ledger, findings })).toMatchObject({ added: 13_100, scripts: 0 });
    const last = (ledger.first ?? 0) + sum(late.map(({ amount }) => amount));
    expect(priceStory({ ledger: { ...ledger, last: last as Paise }, findings }).scripts).toBeGreaterThan(0);
  });
});

describe('what was added after the product page', () => {
  const line = (label: string, amount: number, region: 'cart-line' | 'summary' = 'summary') => ({
    ...{ label, amount: rupees(amount), region },
  });
  const kurta = { title: 'Block print kurta', price: rupees(1299), inStock: true };
  const storyOf = (...steps: ReturnType<typeof line>[][]) => {
    const seen = steps.map((rows, index) => makeObservation(index + 1, index === 0 ? 'cart' : 'payment', { rows }));
    const purchase = makeJourney([makeObservation(0, 'product', { offer: kurta }), ...seen]);
    return priceStory(assess({ purchase, answers: [] })).added;
  };
  const one = line('Block print kurta', 1299, 'cart-line');
  const fee = line('Platform fee', 29);

  test('is not the second piece the shopper asked for', () => {
    const two = { ...line('Block print kurta', 2598, 'cart-line'), quantity: 2 };
    expect(storyOf([two, line('Total', 2598)], [two, fee, line('Total', 2627)])).toBe(2900);
  });
  test('is not made smaller by a coupon', () => {
    const coupon = { ...line('Coupon', 100), minus: true };
    expect(storyOf([one, line('Total', 1299)], [one, coupon, fee, line('Total', 1228)])).toBe(2900);
  });
  test('holds a price that went up, and a total that nothing explains', () => {
    const dearer = line('Block print kurta', 1399, 'cart-line');
    expect(storyOf([dearer, line('Total', 1399)], [dearer, line('Total', 1399)])).toBe(10_000);
    expect(storyOf([one, line('Total', 1299)], [line('Total', 1350)])).toBe(5100);
  });
  test('is nothing in an honest shop', () => {
    expect(storyOf([one, line('Total', 1299)], [one, line('Total', 1299)])).toBe(0);
  });
});

describe('an amount', () => {
  test('gets smaller until it fits, then changes face, then gives up', () => {
    const text = writeAmount(129_900 as Paise, 'price');
    expect(fitAmount(text, 68, 480)).toBe(68);
    expect(fitAmount(text, 68, 100)).toBe(33);
    expect(fitAmount(text, 68, 60)).toBe('small');
    expect(fitAmount(text, 68, 20)).toBeNull();
  });
  test('has a plus only when it was added', () => {
    expect(writeAmount(9_900 as Paise, 'added')).toBe('+\u20b999');
    expect(writeAmount(-9_900 as Paise, 'added')).not.toContain('+');
  });
});

const aRect = fc.record({
  x: fc.integer({ min: 0, max: 300 }),
  y: fc.integer({ min: 0, max: 700 }),
  w: fc.integer({ min: 1, max: 90 }),
  h: fc.integer({ min: 1, max: 144 }),
});

describe('a picture', () => {
  const whole = { w: 390, h: 844 };
  test('is cut inside the screenshot and around everything it is about', async () => {
    await fc.assert(
      fc.property(fc.array(aRect, { minLength: 1, maxLength: 4 }), (rects) => {
        const crop = cropAround(rects, whole);
        expect(crop.x).toBeGreaterThanOrEqual(0);
        expect(crop.y).toBeGreaterThanOrEqual(0);
        expect(crop.x + crop.w).toBeLessThanOrEqual(whole.w + 0.001);
        expect(crop.y + crop.h).toBeLessThanOrEqual(whole.h + 0.001);
        for (const rect of rects) {
          expect(rect.x).toBeGreaterThanOrEqual(crop.x - 0.001);
          expect(rect.y + rect.h).toBeLessThanOrEqual(crop.y + crop.h + 0.001);
        }
      }),
    );
  });
  test('never has two sizes on top of each other, or one on a button', async () => {
    const [, bag] = purchase().observations;
    const [control] = bag?.controls ?? [];
    if (!bag || !control) throw new Error('the fixture has a button');
    await fc.assert(
      fc.property(fc.array(aRect, { minLength: 1, maxLength: 4 }), (rects) => {
        const controls = rects.map((rect, index) => ({ ...control, id: `c${index}`, rect }));
        const ids = controls.map(({ id }) => id);
        const { outlines } = planPicture({ ...bag, controls }, shotRef('s2'), 'o2', ids);
        const tags = outlines.flatMap(({ tag }) => tag ?? []);
        for (const [index, tag] of tags.entries()) {
          expect(rects.some((rect) => overlaps(rect, tag))).toBe(false);
          expect(tags.slice(index + 1).some((other) => overlaps(other, tag))).toBe(false);
        }
      }),
    );
  });
  test('says which buttons lie outside it', () => {
    const [, bag] = purchase().observations;
    if (!bag) throw new Error('the fixture has a bag');
    const controls = bag.controls.map((control, index) =>
      index === 0 ? { ...control, rect: { ...control.rect, y: 3000 } } : control,
    );
    const plan = planPicture({ ...bag, controls }, shotRef('s2'), 'o2', ['o2.c1', 'o2.c2']);
    expect(plan.outlines).toHaveLength(1);
    expect(plan.outside.map(({ button }) => button?.text)).toEqual(['Yes, protect it']);
  });
  test('survives a screenshot that claims no scale', () => {
    const [, bag] = purchase().observations;
    if (!bag) throw new Error('the fixture has a bag');
    const plan = planPicture(bag, { ...shotRef('s2'), scale: 0 }, 'o2', []);
    expect(plan.crop.w).toBeGreaterThan(0);
  });
});

describe('small facts', () => {
  test('a reference says which journey it is in', () => {
    expect(placeRef('o3.r2')).toEqual({ purpose: 'purchase', id: 'o3.r2' });
    expect(placeRef('cancel:o2.c1')).toEqual({ purpose: 'cancel', id: 'o2.c1' });
    expect(placeRef('other:o2')).toEqual({ purpose: 'purchase', id: 'other:o2' });
  });
  test('a day is a day in India', () => {
    expect(showDay('2026-12-22T20:00:00.000Z')).toBe('23 December 2026');
    expect(showDay('soon')).toBe('soon');
  });
  test('a site is its host, or whatever was recorded', () => {
    expect(showSite('https://shop.example.in/cart')).toBe('shop.example.in');
    expect(showSite('file:///x')).toBe('file:///x');
    expect(showSite('not an address')).toBe('not an address');
  });
  test.each([
    [0, '0 B'],
    [999, '999 B'],
    [4_600_000, '4.6 MB'],
    [46_000_000, '46 MB'],
    [2_000_000_000_000, '2000 GB'],
  ])('%i bytes is %s', (bytes, words) => {
    expect(showSize(bytes)).toBe(words);
  });
});
