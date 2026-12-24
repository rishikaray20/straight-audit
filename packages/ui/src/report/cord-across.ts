// The path of a cord that runs across a page: level where nothing was added, through a knot for each
// thing found, over itself in an open loop where a person has to look, and up or down with the price.
import type { DeepPoint } from '../thread/geometry.ts';
import { mix } from '../thread/geometry.ts';
import { GRIP, overhand, STAND_OFF } from '../thread/knot.ts';

interface Span {
  /** Its middle, and how far it reaches to each side. */
  readonly x: number;
  readonly half: number;
}
interface Tied extends Span {
  readonly kind: 'knot' | 'loop';
  readonly y: number;
}
interface Slope extends Span {
  readonly kind: 'slope';
  readonly before: number;
  readonly after: number;
}
export type Turn = Tied | Slope;

const SAG_SHARE = 0.014;
const DEEPEST_SAG = 5;
const SPACING = 16;
const LOOP_SAMPLES = 40;

/** `slack` sinks a little between the places it is held at. One that hangs straight down is `taut`. */
export type Hold = 'slack' | 'taut';

const stretch = (from: number, to: number, y: number, hold: Hold): DeepPoint[] => {
  const length = Math.max(0, to - from);
  const sag = hold === 'slack' ? Math.min(DEEPEST_SAG, length * SAG_SHARE) : 0;
  const count = Math.max(1, Math.round(length / SPACING));
  return Array.from({ length: count + 1 }, (_, step) => {
    const share = step / count;
    return { x: from + length * share, y: y + 4 * sag * share * (1 - share), z: 0 };
  });
};

const smooth = (share: number) => share * share * (3 - 2 * share);

const slope = ({ x, half, before, after }: Slope): DeepPoint[] =>
  Array.from({ length: 13 }, (_, step) => ({
    x: x + (step / 6 - 1) * half,
    y: mix(before, after, smooth(step / 12)),
    z: 0,
  }));

/** One turn of a rolling circle, as in the mark for "Needs your eyes". */
const loop = ({ x, half, y }: Tied): DeepPoint[] => {
  const size = half / (6 * Math.PI);
  return Array.from({ length: LOOP_SAMPLES + 1 }, (_, step) => {
    const angle = ((step / LOOP_SAMPLES) * 2 - 1) * Math.PI;
    return {
      x: x + (6 * angle - 15 * Math.sin(angle)) * size,
      y: y - 11.5 * (1 + Math.cos(angle)) * size,
      z: angle > 1.4 && angle < 2.9 ? 1 : 0,
    };
  });
};

const knot = ({ x, half, y }: Tied): DeepPoint[] => {
  const radius = half / GRIP;
  const shape = { centre: { x, y: y - radius * STAND_OFF }, radius, turn: -0.12 };
  return overhand('across', shape, { left: { x: x - half, y }, right: { x: x + half, y } });
};

const shapeOf = (turn: Turn) => {
  if (turn.kind === 'slope') return slope(turn);
  return turn.kind === 'knot' ? knot(turn) : loop(turn);
};

export interface CordRun {
  readonly from: number;
  readonly to: number;
  /** Where the cord lies at its beginning. */
  readonly start: number;
  readonly hold: Hold;
}

/** One unbroken line along a run, through each turn in order. */
export const cordAcross = (turns: readonly Turn[], { from, to, start, hold }: CordRun): DeepPoint[] => {
  const path: DeepPoint[] = [];
  let x = from;
  let y = start;
  for (const turn of turns) {
    path.push(...stretch(x, turn.x - turn.half, y, hold), ...shapeOf(turn));
    x = turn.x + turn.half;
    y = turn.kind === 'slope' ? turn.after : turn.y;
  }
  path.push(...stretch(x, to, y, hold));
  return path;
};
