import { describe, expect, test } from 'vitest';
import { crossingCord, fray, inkedCord, lyingCord, toPath } from '../../src/thread/index.ts';

const run = [
  { x: 0, y: 0 },
  { x: 40, y: 0 },
  { x: 100, y: 0 },
];
const marksIn = (path: string) => path.split('Q').length - 1;

describe('cord layers', () => {
  test('are painted from the shadow up, and the plain cord leaves out only the twist', () => {
    expect(lyingCord(9).map(({ ink }) => ink)).toEqual(['shadow', 'edge', 'thread', 'twist']);
    expect(lyingCord(9, 'plain').map(({ ink }) => ink)).toEqual(['shadow', 'edge', 'thread']);
    expect(crossingCord(9, 'twisted', 0)[0]?.ink).toBe('outline');
    expect(inkedCord(9)[0]?.ink).toBe('outline');
  });

  test('twist marks are evenly spaced along the run, whatever its corners', () => {
    const twist = lyingCord(10).at(-1);
    if (!twist) throw new Error('no twist layer');
    const path = toPath(twist, [run]);
    expect(marksIn(path)).toBe(Math.round(100 / 5.8));
    expect(path).not.toContain('NaN');
  });

  test('marks on a crossing piece fall where the cord beneath already has them', () => {
    const [whole, piece] = [lyingCord(10).at(-1), crossingCord(10, 'twisted', 40).at(-1)];
    if (!whole || !piece) throw new Error('no twist layer');
    const later = toPath(whole, [run]);
    const own = toPath(piece, [run.slice(1)]);
    expect(later.endsWith(own)).toBe(true);
  });

  test('the frayed end spreads from the cord and bends towards a pointer', () => {
    const still = fray({ x: 0, y: 0 }, 1, 0, 9);
    const leaning = fray({ x: 0, y: 0 }, 1, 0, 9, 12);
    expect(still).toHaveLength(7);
    expect(still.every(([start]) => Math.abs(start?.y ?? 9) < 4.5)).toBe(true);
    expect(still[0]?.at(-1)?.y).toBeLessThan(-8);
    expect((leaning[3]?.at(-1)?.y ?? 0) - (still[3]?.at(-1)?.y ?? 0)).toBeCloseTo(12);
  });
});
