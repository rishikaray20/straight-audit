// A cord that hangs down the side of the panel. The price pushes it to the right.
import { cordAcross, type Turn } from '../report/cord-across.ts';
import type { DeepPoint } from '../thread/geometry.ts';
import { GRIP } from '../thread/knot.ts';

export const CORD = { weight: 7, radius: 14, base: 26, reach: 40 } as const;
const HALF = GRIP * CORD.radius;

export interface Tie {
  /** How far down the panel it is. */
  readonly y: number;
  /** How far right of the first price the cord lies from here on. */
  readonly level: number;
  readonly kind: 'knot' | 'loop' | 'none';
  /** From 0 to 1 while a knot is being tied. */
  readonly grown: number;
}

const SLOPE = 13;

/** The cord moves over just above each knot, so the knot is tied at the new price. */
const turnsFor = ({ y, level, kind, grown }: Tie, before: number): Turn[] => {
  const half = kind === 'none' ? 0 : HALF * Math.max(0.05, grown);
  const slope: Turn[] =
    level === before ? [] : [{ kind: 'slope', x: y - half - SLOPE, half: SLOPE, before: -before, after: -level }];
  return kind === 'none' ? slope : [...slope, { kind, x: y, half, y: -level }];
};

/** Turns a run across into one that goes down, with a rise to the right. */
const hangDown = ({ x, y, z }: DeepPoint): DeepPoint => ({ x: CORD.base - y, y: x, z });

export interface Drop {
  readonly from: number;
  readonly to: number;
  /** Where the first price lies. */
  readonly start: number;
}

export const cordDown = (ties: readonly Tie[], { from, to, start }: Drop): DeepPoint[] => {
  const turns = ties.flatMap((tie, index) => turnsFor(tie, ties[index - 1]?.level ?? start));
  return cordAcross(turns, { from, to, start: -start, hold: 'taut' }).map(hangDown);
};
