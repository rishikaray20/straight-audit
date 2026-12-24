import { describe, expect, test } from 'vitest';
import { crossingsOf, type DeepPoint, overhand, place, trefoil } from '../../src/thread/index.ts';

const shape = { centre: { x: 200, y: 100 }, radius: 40, turn: 0 };
const gaps = (path: readonly DeepPoint[]) =>
  path.slice(1).map((point, index) => Math.hypot(point.x - (path[index]?.x ?? 0), point.y - (path[index]?.y ?? 0)));

/** How many times the path crosses itself, counted from its own segments. */
const selfCrossings = (path: readonly DeepPoint[]) => {
  const turn = (a: DeepPoint, b: DeepPoint, c: DeepPoint) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  let count = 0;
  path.forEach((a, i) => {
    const b = path[i + 1];
    if (!b) return;
    for (let j = i + 2; j < path.length - 1; j++) {
      const [c, d] = [path[j], path[j + 1]];
      if (c && d && turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) count++;
    }
  });
  return count;
};

describe('overhand knot', () => {
  const ends = { left: { x: 150, y: 170 }, right: { x: 250, y: 125 } };

  test('is one unbroken line from the cord on one side to the cord on the other', () => {
    const path = overhand('across', shape, ends);
    expect(path[0]).toMatchObject(ends.left);
    expect(path.at(-1)).toMatchObject(ends.right);
    expect(Math.max(...gaps(path))).toBeLessThan(16);
  });

  test('crosses itself three times, as an overhand knot does, and goes over in some of them', () => {
    const path = overhand('across', shape, ends);
    expect(selfCrossings(path)).toBe(3);
    expect(crossingsOf(path).length).toBeGreaterThanOrEqual(2);
  });

  test('ties the same knot on a cord that runs down', () => {
    const turned = {
      left: place('down', ends.left.x, ends.left.y),
      right: place('down', ends.right.x, ends.right.y),
    };
    const centre = { x: 160, y: 200 };
    const path = overhand('down', { centre, radius: 40, turn: Math.PI / 2 }, turned);
    expect(path[0]).toMatchObject(turned.left);
    expect(path.at(-1)).toMatchObject(turned.right);
  });

  test('the closed knot ends where it began', () => {
    const path = trefoil(shape);
    expect(path[0]?.x).toBeCloseTo(path.at(-1)?.x ?? 0);
    expect(path[0]?.y).toBeCloseTo(path.at(-1)?.y ?? 0);
    expect(crossingsOf(path)).toHaveLength(3);
  });

  test('each piece on top knows how much cord came before it', () => {
    const path = [0, 0, 1, 1, 0].map((z, index) => ({ x: index * 10, y: 0, z }));
    expect(crossingsOf(path)).toEqual([{ points: [path[2], path[3]], after: 20 }]);
  });
});
