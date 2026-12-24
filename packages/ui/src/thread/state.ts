// Everything the thread knows between two frames, and how one tick changes it. No canvas, no clock.
import {
  alongAt,
  type Cord,
  HANGING,
  layCord,
  nearestPoint,
  type Pins,
  pluck,
  restlessness,
  ring,
  SLACK,
  settle,
  stepCord,
  TAUT,
} from './cord.ts';
import { drift, type Fibre, puff } from './fibres.ts';
import { type Axis, at, clamp, offOf, type Point, place } from './geometry.ts';
import { GRIP } from './knot.ts';
import type { Route, RouteKnot } from './route.ts';
import { fallAway, freshSlip, hangOn, isStill, type SlipMotion, stillSlip } from './slip-motion.ts';

export interface ThreadShape {
  readonly axis: Axis;
  /** Where the cord starts and ends along the run, in canvas pixels. */
  readonly from: number;
  readonly to: number;
  /** Where it lies when it is straight. */
  readonly base: number;
  readonly weight: number;
  /** How far a slip can fall before it has left the picture. */
  readonly floor: number;
}
export interface TiedKnot {
  readonly spec: RouteKnot;
  readonly side: -1 | 1;
  readonly turn: number;
  readonly radius: number;
  /** Ticks to wait after the pull. The knot nearest the frayed end goes first. */
  readonly wait: number;
  readonly loose: boolean;
  readonly slip: SlipMotion;
}
export interface ThreadState {
  readonly shape: ThreadShape;
  readonly cord: Cord;
  readonly pins: Pins;
  readonly knots: readonly TiedKnot[];
  readonly fibres: readonly Fibre[];
  readonly pulled: boolean;
  /** Where a hand holds the frayed end, off the run, or null. */
  readonly held: number | null;
  /** How far the frayed end bends towards a pointer, now and wanted. */
  readonly lean: number;
  readonly leanTo: number;
  /** From 0 to 1 while the cord runs in for the first time. */
  readonly run: number;
  /** The most anything moved in the last tick. */
  readonly motion: number;
}

export const STILL_BELOW = 0.03;
const TICKS_BETWEEN_KNOTS = 5;
const RUN_IN_TICKS = 43;

const pinAt = (cord: Cord, along: number, off: number): [number, number] => [nearestPoint(cord, along), off];

const pinsFor = (cord: Cord, base: number, route: Route): Pins => {
  const end = route.stops.at(-1)?.off ?? base;
  return new Map([
    [0, base],
    ...route.pins.map(({ along, off }) => pinAt(cord, along, off)),
    [cord.off.length - 1, end],
  ]);
};

export const freshThread = (shape: ThreadShape, run: number): ThreadState => {
  const cord = layCord(shape.from, shape.to, shape.base);
  return {
    shape,
    cord,
    pins: pinsFor(cord, shape.base, { stops: [], knots: [], pins: [] }),
    knots: [],
    fibres: [],
    pulled: false,
    held: null,
    lean: 0,
    leanTo: 0,
    run,
    motion: 1,
  };
};

const tie = (spec: RouteKnot, index: number): TiedKnot => {
  const side = index % 2 === 0 ? -1 : 1;
  return { spec, side, turn: 0.18 * side, radius: 0, wait: 0, loose: false, slip: freshSlip(side) };
};

/** Follows a new route. Knots already tied stay as they are, so only the new ones form. */
export const followRoute = (state: ThreadState, route: Route): ThreadState => {
  if (state.pulled) return state;
  const known = new Map(state.knots.map((knot) => [knot.spec.id, knot]));
  const knots = route.knots.map((spec, index) => {
    const old = known.get(spec.id);
    return old ? { ...old, spec } : tie(spec, index);
  });
  return { ...state, pins: pinsFor(state.cord, state.shape.base, route), knots, motion: 1 };
};

export const pullStraight = (state: ThreadState): ThreadState => {
  if (state.pulled) return state;
  ring(state.cord, 7);
  const last = state.cord.off.length - 1;
  return {
    ...state,
    pulled: true,
    held: null,
    motion: 1,
    pins: new Map([
      [0, state.shape.base],
      [last, state.shape.base],
    ]),
    knots: state.knots.map((knot, index, all) => ({
      ...knot,
      wait: (all.length - 1 - index) * TICKS_BETWEEN_KNOTS,
    })),
  };
};

const untie = (knot: TiedKnot, floor: number): TiedKnot => {
  if (knot.wait > 0) return { ...knot, wait: knot.wait - 1 };
  const radius = knot.radius < 0.5 ? 0 : knot.radius * 0.8;
  const loose = knot.loose || radius < knot.spec.radius * 0.45;
  return { ...knot, radius, loose, slip: loose ? fallAway(knot.slip, knot.side, floor) : knot.slip };
};

const tighten = (knot: TiedKnot, jolt: number): TiedKnot => ({
  ...knot,
  radius: knot.radius + (knot.spec.radius - knot.radius) * 0.16,
  slip: hangOn(knot.slip, jolt),
});

const pointOf = ({ cord, shape }: ThreadState, along: number): Point => {
  const index = nearestPoint(cord, along);
  return place(shape.axis, along, at(cord.off, index));
};

const joltAt = ({ cord }: ThreadState, { spec }: TiedKnot) => {
  const index = nearestPoint(cord, spec.along);
  return at(cord.off, index) - at(cord.before, index);
};

const knotMotion = (before: TiedKnot, now: TiedKnot) =>
  Math.max(
    Math.abs(now.radius - before.radius),
    Math.abs(now.slip.fall - before.slip.fall),
    now.wait > 0 || !(now.loose || isStill(now.slip)) ? 1 : 0,
  );

const stepKnots = (state: ThreadState): TiedKnot[] =>
  state.knots.map((knot) => (state.pulled ? untie(knot, state.shape.floor) : tighten(knot, joltAt(state, knot))));

const newFibres = (state: ThreadState, now: readonly TiedKnot[], random: () => number): Fibre[] =>
  now.flatMap((knot, index) => {
    const wasTied = state.knots[index]?.loose === false;
    return knot.loose && wasTied ? puff(pointOf(state, knot.spec.along), random) : [];
  });

const tensionOf = ({ pulled, shape }: ThreadState) => {
  if (pulled) return TAUT;
  return shape.axis === 'across' ? SLACK : HANGING;
};

const heldPins = ({ pins, held, cord }: ThreadState): Pins =>
  held === null ? pins : new Map([...pins, [cord.off.length - 1, held]]);

/** One sixtieth of a second. `random` is passed in so a test can repeat it. */
export const tick = (state: ThreadState, random: () => number): ThreadState => {
  stepCord(state.cord, heldPins(state), tensionOf(state));
  const run = Math.min(1, state.run + 1 / RUN_IN_TICKS);
  const lean = state.lean + (state.leanTo - state.lean) * 0.18;
  const knots = stepKnots(state);
  const fibres = [...drift(state.fibres), ...newFibres(state, knots, random)];
  const motion = Math.max(
    restlessness(state.cord),
    run < 1 ? 1 : 0,
    Math.abs(state.leanTo - lean) * 0.05,
    fibres.length > 0 || state.held !== null ? 1 : 0,
    ...knots.map((knot, index) => knotMotion(state.knots[index] ?? knot, knot)),
  );
  return { ...state, run, lean, knots, fibres, motion };
};

/** Where everything ends up, with no movement in between. */
export const settled = (state: ThreadState): ThreadState => {
  settle(state.cord, state.pins, tensionOf(state));
  const rest = (knot: TiedKnot): TiedKnot =>
    state.pulled
      ? { ...knot, radius: 0, loose: true, slip: { ...stillSlip, fall: state.shape.floor } }
      : { ...knot, radius: knot.spec.radius, slip: stillSlip };
  return { ...state, run: 1, lean: 0, leanTo: 0, fibres: [], motion: 0, knots: state.knots.map(rest) };
};

export const pluckAt = (state: ThreadState, along: number, speed: number): ThreadState => {
  pluck(state.cord, state.pins, along, speed);
  return { ...state, motion: 1 };
};

export const holdAt = (state: ThreadState, held: number | null): ThreadState =>
  state.pulled || held === state.held ? state : { ...state, held, motion: 1 };

const SMALLEST_LEAN = 0.3;
export const leanTo = (state: ThreadState, amount: number): ThreadState =>
  Math.abs(amount - state.leanTo) < SMALLEST_LEAN ? state : { ...state, leanTo: amount, motion: 1 };

export const skipRunIn = (state: ThreadState): ThreadState => (state.run < 1 ? { ...state, run: 1 } : state);

/** The point on the cord at one place along the run. */
export const cordPoint = (state: ThreadState, along: number): Point => pointOf(state, along);
/** Where a slip's string is tied: on the cord as it leaves the knot. */
export const knotFoot = (state: ThreadState, { spec, radius }: TiedKnot): Point =>
  place(state.shape.axis, spec.along, offOf(state.shape.axis, cordPoint(state, spec.along + radius * GRIP)));
export const endPoint = (state: ThreadState): Point => cordPoint(state, state.shape.to);

/** All points from one place along the run to another, for drawing. */
export const cordRun = ({ cord, shape }: ThreadState, from: number, to: number): Point[] => {
  const start = clamp(Math.ceil((from - cord.from) / cord.spacing), 0, cord.off.length - 1);
  const end = clamp(Math.floor((to - cord.from) / cord.spacing), 0, cord.off.length - 1);
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, step) =>
    place(shape.axis, alongAt(cord, start + step), at(cord.off, start + step)),
  );
};
