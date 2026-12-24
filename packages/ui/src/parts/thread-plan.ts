// Where the cord, its knots and its slips go inside a box. Across a wide box they are planned from its
// size. Down a narrow one they are read from the page, so long words and large text push things apart.
import { clamp } from '../thread/geometry.ts';
import { hangSlips, planRoute, type Route, type RoutePin, type RouteStep } from '../thread/route.ts';
import type { ThreadShape } from '../thread/state.ts';

export interface ViewSize {
  readonly width: number;
  readonly height: number;
}
/** The choices a page can make about a thread that runs across. All in pixels of the box. */
export interface AcrossSpace {
  readonly base: number;
  readonly stops: readonly number[];
  readonly to: number;
  readonly reach: number;
  readonly weight: number;
  readonly knotRadius: number;
  /** The stretch slips may hang in. */
  readonly slipsFrom: number;
  readonly slipSize: number;
}
export interface SlipSpot {
  readonly size: number;
  /** Where the slip starts, across the box. Null when the page itself places it. */
  readonly start: number | null;
  /** How far in from its left edge the string is tied. */
  readonly hole: number;
}
export interface ThreadPlan {
  readonly shape: ThreadShape;
  readonly route: Route;
  readonly slips: ReadonlyMap<string, SlipSpot>;
  /** Where each stop is, for the steps seen and those still to come. */
  readonly stops: readonly RoutePin[];
}

/** The least a string is tied in from either edge of a slip. */
export const SLIP_HOLE = 34;
const SLIP_GAP = 14;

/** Straight under the knot when the slip is there, or as near to it as the slip reaches. */
const hangUnder = (along: number, start: number, size: number): SlipSpot => ({
  size,
  start,
  hole: clamp(along - start, SLIP_HOLE, Math.max(SLIP_HOLE, size - SLIP_HOLE)),
});

export const planAcross = (steps: readonly RouteStep[], size: ViewSize, space: AcrossSpace): ThreadPlan => {
  const route = planRoute(steps, { ...space, towards: -1 });
  const row = hangSlips(
    route.knots.map(({ along }) => along),
    { from: space.slipsFrom, to: space.to, size: space.slipSize, gap: SLIP_GAP, hole: SLIP_HOLE },
  );
  return {
    shape: {
      axis: 'across',
      from: 0,
      to: space.to,
      base: space.base,
      weight: space.weight,
      floor: size.height - space.base + space.reach + 80,
    },
    route,
    slips: new Map(route.knots.map(({ id, along }, index) => [id, hangUnder(along, row.starts[index] ?? 0, row.size)])),
    stops: space.stops.map(
      (along, index) => route.stops[index] ?? { along, off: route.stops.at(-1)?.off ?? space.base },
    ),
  };
};

/** What the page says about a thread that runs down: where each stop and each slip begins. */
export interface DownMeasure {
  readonly height: number;
  readonly stops: readonly number[];
  readonly slips: ReadonlyMap<string, number>;
}
const DOWN = { base: 22, reach: 46, weight: 7, knotRadius: 25, fall: 420, tail: 40 } as const;

export const planDown = (steps: readonly RouteStep[], { height, stops, slips }: DownMeasure): ThreadPlan => ({
  stops: [],
  shape: {
    axis: 'down',
    from: 0,
    to: height - DOWN.tail,
    base: DOWN.base,
    weight: DOWN.weight,
    floor: DOWN.fall,
  },
  route: planRoute(steps, { ...DOWN, towards: 1, stops, knotsAt: slips }),
  slips: new Map([...slips.keys()].map((id) => [id, { size: 0, start: null, hole: SLIP_HOLE }])),
});

export interface SlipPose {
  readonly transform: string;
  /** The string from the knot to the hole in the slip. */
  readonly string: { readonly length: number; readonly turn: number };
}
const DROP = 20;
const LONG_DROP = 46;
const HOLE_DEPTH = 15;

interface Place {
  readonly x: number;
  readonly y: number;
  readonly drift: number;
  readonly fall: number;
  readonly turn: number;
}

/** Puts a slip on its string. One that had to move aside hangs lower, on a longer, slanted string. */
export const poseAcross = ({ x, y, drift, fall, turn }: Place, start: number, hole: number): SlipPose => {
  const aside = start + hole - x;
  const drop = DROP + Math.min(1, Math.abs(aside) / 60) * (LONG_DROP - DROP);
  return {
    transform: `translate3d(${(start + drift).toFixed(1)}px,${(y + drop + fall).toFixed(1)}px,0) rotate(${turn.toFixed(4)}rad)`,
    // The string turns with the slip, so the slip's own turn is taken off again.
    string: { length: Math.hypot(aside, drop + HOLE_DEPTH), turn: Math.atan2(aside, drop + HOLE_DEPTH) + turn },
  };
};

/** From where the cord leaves a knot to the far side of the knot, where a string from the side begins. */
const KNOT_SIDE = 32;
const LONGEST_FLAT = 80;
/** Beside a cord that runs down, the string is tied from the side. */
export const poseDown = ({ x, drift, fall, turn }: Place, left: number): SlipPose => ({
  transform: `translate3d(${drift.toFixed(1)}px,${fall.toFixed(1)}px,0) rotate(${turn.toFixed(4)}rad)`,
  string: { length: Math.max(20, Math.min(LONGEST_FLAT, left + SLIP_HOLE - KNOT_SIDE - x)), turn: Math.PI / 2 },
});
