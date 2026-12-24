// Turns the prices of a journey into where the cord goes: one stop a step, one knot an addition, and a
// climb in proportion to how much the price has grown. All in pixels, along and off the run.
import { clamp } from './geometry.ts';
import { GRIP } from './knot.ts';

export interface RouteStep {
  readonly total: number;
  /** What was added since the step before, in the order it should be tied. */
  readonly added: readonly { readonly id: string; readonly amount: number }[];
}
export interface RouteSpace {
  /** Where the first and the last stop sit along the run. */
  readonly first: number;
  readonly last: number;
  /** How many stops the whole journey has, seen or not. */
  readonly stops: number;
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

const climber = (steps: readonly RouteStep[], { base, towards, reach }: RouteSpace) => {
  const first = steps[0]?.total ?? 0;
  const shareOf = (total: number) => (first > 0 ? (total - first) / first : 0);
  const most = Math.max(0, ...steps.map(({ total }) => Math.abs(shareOf(total))));
  const scale = Math.min(PIXELS_A_HUNDREDTH * 100, most > 0 ? reach / most : Number.POSITIVE_INFINITY);
  return (total: number) => base + towards * shareOf(total) * scale;
};

/** Knots tied at one step share the stretch before its stop. The last sits on the stop itself. */
const knotSpacing = (stretch: number, count: number, radius: number) => Math.min(stretch / (count + 0.5), radius * 5);

const planStep = (step: RouteStep, stop: number, before: number, stretch: number, radius: number) => {
  const gap = knotSpacing(stretch, step.added.length, radius);
  const small = Math.min(radius, gap * 0.4);
  const start = step.total - step.added.reduce((sum, { amount }) => sum + amount, 0);
  let price = before === step.total ? start : before;
  return step.added.map(({ id, amount }, index) => {
    const from = price;
    price = index === step.added.length - 1 ? step.total : price + amount;
    return { id, along: stop - (step.added.length - 1 - index) * gap, radius: small, from, to: price };
  });
};

export const planRoute = (steps: readonly RouteStep[], space: RouteSpace): Route => {
  const climb = climber(steps, space);
  const stretch = (space.last - space.first) / Math.max(1, space.stops - 1);
  const route = { stops: [] as RoutePin[], knots: [] as RouteKnot[], pins: [] as RoutePin[] };
  let before = steps[0]?.total ?? 0;
  steps.forEach((step, index) => {
    const along = space.first + stretch * index;
    const off = climb(step.total);
    const tied = planStep(step, along, before, stretch, space.knotRadius);
    if (tied.length === 0 && step.total !== before)
      route.pins.push({ along: along - space.knotRadius * GRIP, off: climb(before) });
    for (const knot of tied) {
      const grip = knot.radius * GRIP;
      route.pins.push(
        { along: knot.along - grip, off: climb(knot.from) },
        { along: knot.along + grip, off: climb(knot.to) },
      );
      route.knots.push({ id: knot.id, along: knot.along, off: climb(knot.to), radius: knot.radius });
    }
    if (tied.length === 0) route.pins.push({ along, off });
    route.stops.push({ along, off });
    before = step.total;
  });
  return route;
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
  const over = Math.max(0, (starts.at(-1) ?? 0) + fitted - to);
  if (over > 0) {
    const mirrored = starts.map((start) => -(start - 0)).reverse();
    mirrored[0] = -(to - fitted);
    pushApart(mirrored, fitted + gap);
    return { size: fitted, starts: mirrored.map((start) => -start).reverse() };
  }
  return { size: fitted, starts };
};
