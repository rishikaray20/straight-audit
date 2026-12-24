import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { hangSlips, planRoute, type RouteStep } from '../../src/thread/index.ts';

const space = {
  stops: [100, 320, 540, 760],
  base: 400,
  towards: -1,
  reach: 110,
  knotRadius: 32,
} as const;
const demo: RouteStep[] = [
  { total: 1299, added: [] },
  { total: 1398, added: [{ id: 'cover', amount: 99 }] },
  { total: 1398, added: [] },
  { total: 1427, added: [{ id: 'fee', amount: 29 }] },
];

describe('route', () => {
  test('puts one stop a step and one knot an addition, higher as the price grows', () => {
    const { stops, knots } = planRoute(demo, space);
    expect(stops.map(({ along }) => along)).toEqual([100, 320, 540, 760]);
    expect(knots.map(({ id }) => id)).toEqual(['cover', 'fee']);
    expect(knots.map(({ along }) => along)).toEqual([320, 760]);
    const offs = stops.map(({ off }) => off);
    expect(offs[0]).toBe(400);
    expect(offs[1]).toBe(offs[2]);
    expect(offs[3]).toBeLessThan(offs[1] ?? 0);
    expect(400 - (offs[3] ?? 0)).toBeCloseTo((128 / 1299) * 800);
  });

  test('pushes to the right on a cord that runs down', () => {
    const { stops } = planRoute(demo, { ...space, towards: 1 });
    expect(stops[3]?.off).toBeGreaterThan(400);
  });

  test('climbs without a knot when a step costs more and nothing was hidden', () => {
    const { knots, pins } = planRoute(
      [
        { total: 1000, added: [] },
        { total: 1050, added: [] },
      ],
      space,
    );
    expect(knots).toEqual([]);
    expect(pins.map(({ off }) => off)).toEqual([400, 400, 360]);
  });

  test('ties several knots before one stop, smaller so that they fit, each at its own price', () => {
    const added = ['a', 'b', 'c', 'd'].map((id) => ({ id, amount: 25 }));
    const { knots } = planRoute(
      [
        { total: 1000, added: [] },
        { total: 1100, added },
      ],
      space,
    );
    const alongs = knots.map(({ along }) => along);
    expect(alongs.at(-1)).toBe(320);
    expect(alongs[0]).toBeGreaterThan(100);
    expect(new Set(knots.map(({ off }) => Math.round(off))).size).toBe(4);
    knots.slice(1).forEach((knot, index) => {
      const before = knots[index];
      expect(knot.along - (before?.along ?? 0)).toBeGreaterThan(knot.radius * 2.3);
    });
  });

  test('ties a knot where the page says its slip is', () => {
    const knotsAt = new Map([['cover', 250]]);
    const { knots, pins } = planRoute(demo, { ...space, knotsAt });
    expect(knots.map(({ along }) => along)).toEqual([250, 760]);
    const climb = pins.filter(({ along }) => Math.abs(along - 250) < 60);
    expect(climb.map(({ off }) => Math.round(off))).toEqual([400, 339]);
  });

  test('stays within its reach for any prices, and has nothing to climb from when the first is zero', async () => {
    const total = fc.integer({ min: 1, max: 5_000_000 });
    await fc.assert(
      fc.property(fc.array(total, { minLength: 1, maxLength: 8 }), (totals) => {
        const steps = totals.map((price) => ({ total: price, added: [] }));
        for (const { off } of planRoute(steps, space).stops) expect(Math.abs(off - 400)).toBeLessThanOrEqual(110.001);
      }),
    );
    expect(
      planRoute(
        [
          { total: 0, added: [] },
          { total: 5, added: [] },
        ],
        space,
      ).stops[1]?.off,
    ).toBe(400);
    expect(planRoute([], space).stops).toEqual([]);
  });
});

describe('slips', () => {
  const row = { from: 430, to: 1302, size: 212, gap: 14, hole: 34 };

  test('hang under their knots when there is room', () => {
    expect(hangSlips([700, 1000], row)).toEqual({ size: 212, starts: [666, 966] });
    expect(hangSlips([], row).starts).toEqual([]);
  });

  test('stay inside the right edge', () => {
    expect(hangSlips([1200], row).starts).toEqual([1302 - 212]);
  });

  test('never overlap and never leave the row, however many there are', async () => {
    const knots = fc.array(fc.integer({ min: 0, max: 1400 }), { minLength: 1, maxLength: 6 });
    await fc.assert(
      fc.property(knots, (alongs) => {
        const { size, starts } = hangSlips(
          alongs.sort((a, b) => a - b),
          row,
        );
        starts.forEach((start, index) => {
          expect(start).toBeGreaterThanOrEqual(row.from - 0.001);
          expect(start + size).toBeLessThanOrEqual(row.to + 0.001);
          const next = starts[index + 1];
          if (next !== undefined) expect(next - start).toBeGreaterThanOrEqual(size + row.gap - 0.001);
        });
      }),
    );
  });
});
