import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { cordBetween } from '../src/apart/cords.tsx';
import { labelLeft, labelStep, labelTops } from '../src/apart/labels.ts';
import { boxAround, type Point, project } from '../src/apart/projection.ts';
import { stackRoom } from '../src/apart/room.ts';
import { NAME, PAGE, planStack, ROW, type SheetRows } from '../src/apart/stack-plan.ts';

const OWN = 266;
/** Sheets as the page makes them: the row added last lies lowest. */
const sheetsFor = (count: number): SheetRows[] =>
  Array.from({ length: count }, (_, index) => ({ tops: [OWN + ROW * (count - index)] }));

const planFor = (width: number, height: number, count: number, axis: 'across' | 'down' = 'across') => {
  const { box, centre } = stackRoom({ width, height }, axis);
  return { box, ...planStack(box, centre, OWN, sheetsFor(count)) };
};

/** Height of a line on the screen at one place across it. */
const heightAt = (left: Point, right: Point, x: number) =>
  left.y + ((right.y - left.y) * (x - left.x)) / (right.x - left.x);

const edges = (top: number) => [-PAGE.width / 2, PAGE.width / 2].map((x) => ({ x, y: top - PAGE.height / 2 }));

describe('stack', () => {
  test.each([1, 2, 3, 5])('with %i scripts, no sheet hides the row or the name on the one below', (count) => {
    const { pose, sheets } = planFor(1366, 768, count);
    const rows = [{ tops: [OWN] }, ...sheetsFor(count)];
    sheets.slice(1).forEach((upper, index) => {
      const lower = sheets[index];
      const [left, right] = edges(upper.reach).map((point) => project(pose, point, upper.lift));
      if (!left || !right) throw new Error('a sheet has two ends');
      const ends = edges(rows[index]?.tops[0] ?? 0).map((point) => project(pose, point, lower?.lift ?? 0));
      for (const end of ends) expect(end.y).toBeGreaterThan(heightAt(left, right, end.x));
    });
  });

  test('stays inside its room at every size, with any number of scripts', async () => {
    const sizes = fc.record({
      width: fc.integer({ min: 1000, max: 2560 }),
      height: fc.integer({ min: 700, max: 1440 }),
      count: fc.integer({ min: 1, max: 8 }),
    });
    await fc.assert(
      fc.property(sizes, ({ width, height, count }) => {
        const { box, outline, pose } = planFor(width, height, count);
        expect(outline.left).toBeGreaterThan(box.left - 3);
        expect(outline.top).toBeGreaterThan(box.top - 3);
        expect(outline.left + outline.width).toBeLessThan(box.left + box.width + 3);
        expect(outline.top + outline.height).toBeLessThan(box.top + box.height + 3);
        expect(pose.scale).toBeGreaterThan(0.1);
      }),
    );
  });

  test('uses the whole room on a phone', () => {
    const { outline, box } = planFor(390, 370, 2, 'down');
    expect(outline.height).toBeGreaterThan(box.height * 0.8);
  });

  test('gives each sheet room for its rows and its name', () => {
    const { sheets } = planFor(1366, 768, 2);
    expect(sheets[0]).toMatchObject({ lift: 0, reach: PAGE.height });
    expect(sheets[1]?.reach).toBe(OWN + 2 * ROW + ROW + NAME);
  });
});

describe('labels and cords', () => {
  test('labels keep one step apart and end above the bill', () => {
    const room = { width: 1366, height: 768 };
    const tops = labelTops(room, 6);
    expect(tops).toHaveLength(6);
    expect((tops.at(-1) ?? 0) + labelStep(room, 6)).toBeLessThanOrEqual(768 - 178 + 1);
    expect(labelStep(room, 2)).toBe(142);
    expect(labelLeft(room)).toBe(1366 - 64 - 372);
  });

  test('a cord starts at its row and ends at its label', () => {
    const path = cordBetween({ x: 500, y: 400 }, { x: 900, y: 140 });
    expect(path[0]).toEqual({ x: 500, y: 400, z: 0 });
    expect(path.at(-1)).toEqual({ x: 900, y: 140, z: 0 });
  });

  test('the box around points holds them all', () => {
    expect(
      boxAround([
        { x: 3, y: 9 },
        { x: -2, y: 4 },
      ]),
    ).toEqual({ left: -2, top: 4, width: 5, height: 5 });
  });
});
