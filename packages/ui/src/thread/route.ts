// Turns the prices of a journey into where the cord goes: one stop a step, one knot an addition, and a
// climb in proportion to how much the price has grown. All in pixels, along and off the run.
import { clamp, mix } from './geometry.ts';
import { GRIP } from './knot.ts';

export interface RouteStep {
  readonly total: number;
  /** What was added since the step before, in the order it should be tied. */
  readonly added: readonly { readonly id: string; readonly amount: number }[];
}
export interface RouteSpace {
  /** Where each stop sits along the run, for the steps seen and those still to come. */
  readonly stops: readonly number[];
  /** Where a knot has to sit, by its id. Without this, knots of one step share the stretch before it. */
  readonly knotsAt?: ReadonlyMap<string, number>;
  /** Where the cord lies at the first price. */
  readonly base: number;
  /** Which way a higher price moves it: -1 is up on the page, 1 is to the right. */
  readonly towards: -1 | 1;
  /** The furthest it may move, in pixels. */
  readonly reach: number;
  readonly knotRadius: number;
}
export interface RoutePin {
  readonly along: number;
  readonly off: number;
}
export interface RouteKnot extends RoutePin {
  readonly id: string;
  readonly radius: number;
}
export interface Route {
  readonly stops: readonly RoutePin[];
  readonly knots: readonly RouteKnot[];
  readonly pins: readonly RoutePin[];
}

/** One hundredth of the first price is this many pixels, until the reach is used up. */
const PIXELS_A_HUNDREDTH = 8;

type Climb = (total: number) => number;
const climber = (steps: readonly RouteStep[], { base, towards, reach }: RouteSpace): Climb => {
  const first = steps[0]?.total ?? 0;
  const shareOf = (total: number) => (first > 0 ? (total - first) / first : 0);
  const most = Math.max(0, ...steps.map(({ total }) => Math.abs(shareOf(total))));
  const scale = Math.min(PIXELS_A_HUNDREDTH * 100, most > 0 ? reach / most : Number.POSITIVE_INFINITY);
  return (total) => base + towards * shareOf(total) * scale;
};

/** Knots tied at one step share the stretch before its stop. The last sits on the stop itself. */
const spreadKnots = (stop: number, stretch: number, count: number, radius: number) => {
  const gap = Math.min(stretch / (count + 0.5), radius * 5);
  return Array.from({ length: count }, (_, index) => stop - (count - 1 - index) * gap);
};

/** A knot gets smaller when its neighbour is close, so that two never run into each other. */
const fittingRadius = (alongs: readonly number[], radius: number) => {
  const gaps = alongs.slice(1).map((along, index) => along - (alongs[index] ?? 0));
  return Math.min(radius, ...gaps.map((gap) => gap * 0.4));
};

interface TiedStep {
  readonly knots: readonly RouteKnot[];
  readonly pins: readonly RoutePin[];
}

/** Ties one step: the climb from the price before to the price now is shared by its knots, by amount. */
const tieStep = (
  step: RouteStep,
  alongs: readonly number[],
  before: number,
  space: RouteSpace,
  climb: Climb,
): TiedStep => {
  const radius = fittingRadius(alongs, space.knotRadius);
  const sum = step.added.reduce((total, { amount }) => total + amount, 0) || 1;
  const knots: RouteKnot[] = [];
  const pins: RoutePin[] = [];
  let share = 0;
  step.added.forEach(({ id, amount }, index) => {
    const along = alongs[index] ?? 0;
    const from = climb(mix(before, step.total, share));
    share += amount / sum;
    const off = climb(mix(before, step.total, share));
    pins.push({ along: along - radius * GRIP, off: from }, { along: along + radius * GRIP, off });
    knots.push({ id, along, off, radius });
  });
  return { knots, pins };
};

const climbWithoutKnot = (along: number, before: number, now: number, { knotRadius }: RouteSpace, climb: Climb) => {
  const stop = { along, off: climb(now) };
  return before === now ? [stop] : [{ along: along - knotRadius * GRIP, off: climb(before) }, stop];
};

export const planRoute = (steps: readonly RouteStep[], space: RouteSpace): Route => {
  const climb = climber(steps, space);
  const planned = steps.map((step, index) => {
    const along = space.stops[index] ?? 0;
    const before = steps[index - 1]?.total ?? step.total;
    if (step.added.length === 0)
      return { along, knots: [], pins: climbWithoutKnot(along, before, step.total, space, climb), total: step.total };
    const stretch = along - (space.stops[index - 1] ?? 0);
    const spread = spreadKnots(along, stretch, step.added.length, space.knotRadius);
    const alongs = step.added.map(({ id }, knot) => space.knotsAt?.get(id) ?? spread[knot] ?? along);
    return { along, total: step.total, ...tieStep(step, alongs, before, space, climb) };
  });
  return {
    stops: planned.map(({ along, total }) => ({ along, off: climb(total) })),
    knots: planned.flatMap(({ knots }) => knots),
    pins: planned.flatMap(({ pins }) => pins),
  };
};

export interface SlipSpace {
  readonly from: number;
  readonly to: number;
  /** The size wanted, and the smallest that can still be read. */
  readonly size: number;
  readonly gap: number;
  /** How far in from the slip's own edge its string is tied. */
  readonly hole: number;
}
export interface SlipRow {
  readonly size: number;
  /** Where each slip starts along the run, in the order given. */
  readonly starts: readonly number[];
}

const pushApart = (starts: number[], step: number) => {
  for (let index = 1; index < starts.length; index++)
    starts[index] = Math.max(starts[index] ?? 0, (starts[index - 1] ?? 0) + step);
};

/** Hangs slips under their knots, then moves them along only as far as it takes to stop overlaps. */
export const hangSlips = (knots: readonly number[], { from, to, size, gap, hole }: SlipSpace): SlipRow => {
  const room = to - from;
  const fitted = Math.min(size, (room - gap * (knots.length - 1)) / Math.max(1, knots.length));
  const starts = knots.map((along) => clamp(along - hole, from, to - fitted));
  pushApart(starts, fitted + gap);
  if ((starts.at(-1) ?? 0) + fitted <= to) return { size: fitted, starts };
  // Too far to the right: push back from the other end, which is the same rule seen in a mirror.
  const mirrored = starts.map((start) => -start).reverse();
  mirrored[0] = fitted - to;
  pushApart(mirrored, fitted + gap);
  return { size: fitted, starts: mirrored.map((start) => -start).reverse() };
};
