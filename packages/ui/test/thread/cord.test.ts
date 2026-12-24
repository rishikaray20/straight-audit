import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import {
  alongAt,
  layCord,
  nearestPoint,
  type Pins,
  POINT_LIMIT,
  pluck,
  restlessness,
  ring,
  SLACK,
  settle,
  stepCord,
  TAUT,
} from '../../src/thread/index.ts';

describe('cord', () => {
  test('never has more points than the limit, or fewer than two', () => {
    expect(layCord(0, 900, 100, 5000).off).toHaveLength(POINT_LIMIT);
    expect(layCord(0, 900, 100, 0).off).toHaveLength(2);
  });

  test('finds the point nearest to a place, and stays on the cord beyond its ends', () => {
    const cord = layCord(100, 1000, 0);
    expect(nearestPoint(cord, alongAt(cord, 40))).toBe(40);
    expect(nearestPoint(cord, -500)).toBe(0);
    expect(nearestPoint(cord, 5000)).toBe(POINT_LIMIT - 1);
  });

  test('comes to rest on its pins from anywhere they are put', async () => {
    const height = fc.integer({ min: -200, max: 200 });
    await fc.assert(
      fc.property(height, height, height, (left, middle, right) => {
        const cord = layCord(0, 900, 0);
        const pins: Pins = new Map([
          [0, left],
          [55, middle],
          [POINT_LIMIT - 1, right],
        ]);
        settle(cord, pins, TAUT);
        for (const [index, wanted] of pins) expect(Math.abs((cord.off[index] ?? 0) - wanted)).toBeLessThan(1);
        expect(restlessness(cord)).toBe(0);
        const low = Math.min(left, middle, right) - 1;
        const high = Math.max(left, middle, right) + 1;
        expect(cord.off.every((off) => off >= low && off <= high)).toBe(true);
      }),
      { numRuns: 25 },
    );
    // Half a second alone. Measuring coverage beside a second browser makes the inner loop many times slower.
  }, 60_000);

  test('sags a little between pins when slack, and lies flat when taut', () => {
    const pins: Pins = new Map([
      [0, 0],
      [POINT_LIMIT - 1, 0],
    ]);
    const slack = layCord(0, 900, 0);
    settle(slack, pins, SLACK);
    expect(slack.off[55]).toBeGreaterThan(1);
    expect(slack.off[55]).toBeLessThan(12);
    settle(slack, pins, TAUT);
    expect(Math.abs(slack.off[55] ?? 0)).toBeLessThan(0.1);
  });

  test('a pluck moves the points under it, not the pins, and dies away', () => {
    const cord = layCord(0, 900, 0);
    const pins: Pins = new Map([
      [0, 0],
      [50, 0],
      [POINT_LIMIT - 1, 0],
    ]);
    pluck(cord, pins, alongAt(cord, 50), 400);
    expect(cord.before[50]).toBe(0);
    expect(cord.before[51]).toBeLessThan(-8);
    pluck(cord, pins, alongAt(cord, 0), 5);
    stepCord(cord, pins, TAUT);
    expect(restlessness(cord)).toBeGreaterThan(0.5);
    for (let count = 0; count < 300; count++) stepCord(cord, pins, TAUT);
    expect(restlessness(cord)).toBeLessThan(0.05);
  });

  test('rings along its whole length', () => {
    const cord = layCord(0, 900, 0);
    ring(cord, 7);
    expect(restlessness(cord)).toBeGreaterThan(6);
  });
});
