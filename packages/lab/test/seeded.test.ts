import { replayScript } from '@straight-audit/core';
import { describe, expect, test } from 'vitest';
import { billOf } from '../src/bill.ts';
import { STYLES, seededShop, TESTABLE } from '../src/index.ts';
import { dice, hashOf } from '../src/random.ts';
import { findShop } from '../src/registry.ts';
import { grow } from '../src/seeded.ts';
import { drawPage, sceneAt, scriptsOf, stopsOf } from './scenes.ts';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed);
const everything = (seed: number) => {
  const { shop } = grow(seed);
  return [...stopsOf(shop).map((stop) => drawPage(shop, stop)), ...scriptsOf(shop).values()].join('\n');
};

describe('two hundred seeded shops', () => {
  test('are the same byte for byte each time', () => {
    for (const seed of SEEDS) {
      expect(seededShop(seed)).toEqual(seededShop(seed));
      expect(everything(seed)).toBe(everything(seed));
    }
  });
  test('have journeys that can be replayed, and pages with nothing left out', () => {
    for (const seed of SEEDS) {
      const { journeys } = seededShop(seed);
      for (const { purpose, steps } of journeys) {
        expect(() => replayScript.parse({ schema: 1, site: 'http://localhost', purpose, steps })).not.toThrow();
      }
      expect(everything(seed)).not.toMatch(/\{\d{3,}\}|undefined|NaN|\[object/);
    }
  });
  test('have bills that add up, apart from an amount planted without a reason', () => {
    for (const seed of SEEDS) {
      const { shop } = grow(seed);
      for (const place of ['bag', 'address', 'payment'] as const) {
        const { rows, total } = billOf(sceneAt(shop, { place, index: 0 }));
        const silent = shop.charges.filter(({ label }) => label === '' && place === 'payment');
        const gap = silent.reduce((sum, { amount }) => sum + amount, 0);
        expect(total - rows.reduce((sum, { amount }) => sum + amount, 0)).toBe(gap);
      }
    }
  });
  test('list what was planted, each pattern once', () => {
    const planted = SEEDS.flatMap((seed) => {
      const { truth, style } = seededShop(seed);
      const patterns = truth.map(({ pattern }) => pattern);
      expect(new Set(patterns).size).toBe(patterns.length);
      expect(truth.every((entry) => entry.style === style && entry.verdict !== 'straight')).toBe(true);
      return patterns;
    });
    expect(new Set(planted)).toEqual(new Set(TESTABLE));
    expect(new Set(SEEDS.map((seed) => seededShop(seed).style))).toEqual(new Set(STYLES));
    expect(SEEDS.some((seed) => seededShop(seed).truth.length === 0)).toBe(true);
  });
  test('planted amounts are part of the shop', () => {
    for (const seed of SEEDS) {
      const { shop, seeded } = grow(seed);
      const amounts = [
        ...[...shop.charges, ...shop.items, ...shop.boxes].map(({ amount }) => amount),
        ...shop.pickers.flatMap(({ choices }) => choices.map(({ amount }) => amount)),
        (shop.inBag?.price ?? 0) - shop.product.price,
      ];
      for (const { amount } of seeded.truth) if (amount !== undefined) expect(amounts).toContain(amount);
    }
  });
});

test('a seed is opened by its number', () => {
  expect(findShop('/s41/product').shop).toEqual(grow(41).shop);
  expect(findShop('/product')).toMatchObject({ rest: 'product', shop: { key: '' } });
});

test('the generator is steady and fair enough', () => {
  const rolls = Array.from(
    { length: 6000 },
    (
      (seeded) => () =>
        seeded.roll(6)
    )(dice(3)),
  );
  const counts = [0, 1, 2, 3, 4, 5].map((face) => rolls.filter((roll) => roll === face).length);
  expect(Math.min(...counts)).toBeGreaterThan(850);
  expect(dice(9).shuffle([1, 2, 3, 4, 5, 6])).toEqual(dice(9).shuffle([1, 2, 3, 4, 5, 6]));
  expect([...dice(9).shuffle([3, 1, 2])].sort()).toEqual([1, 2, 3]);
  expect(hashOf('a')).toBe(0xe40c292c);
});
