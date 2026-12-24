// The live thread: a state, a canvas and a clock. It draws only while something moves.
import type { Point } from './geometry.ts';
import { clamp, offOf } from './geometry.ts';
import { type Inks, readInks } from './inks.ts';
import { paintThread } from './paint.ts';
import {
  FULL,
  hasFibres,
  hasTwist,
  isSharp,
  judgeFrame,
  nameOf,
  type Quality,
  type QualityName,
  recover,
} from './quality.ts';
import type { Route } from './route.ts';
import {
  cordPoint,
  endPoint,
  followRoute,
  freshThread,
  holdAt,
  knotFoot,
  leanTo,
  pluckAt,
  pullStraight,
  STILL_BELOW,
  settled,
  skipRunIn,
  type ThreadShape,
  type ThreadState,
  tick,
} from './state.ts';

export interface Clock {
  readonly request: (draw: (now: number) => void) => number;
  readonly cancel: (id: number) => void;
}
export interface SlipPlace {
  readonly id: string;
  /** Where the slip's string is tied, on the canvas. It stays on the cord when the slip falls. */
  readonly x: number;
  readonly y: number;
  /** How far the slip has moved away from there. */
  readonly drift: number;
  readonly fall: number;
  /** Radians. */
  readonly turn: number;
  /** True once it has fallen out of the picture. */
  readonly gone: boolean;
}
export interface ThreadFrame {
  readonly slips: readonly SlipPlace[];
  readonly end: Point;
  readonly pulled: boolean;
}
export interface ThreadOptions {
  readonly shape: ThreadShape;
  /** `run-in` draws the cord from its start once. `still` never moves: it shows each end state. */
  readonly motion: 'run-in' | 'in-place' | 'still';
  readonly inks?: Inks;
  readonly clock?: Clock;
  readonly random?: () => number;
  /** Called after each drawn frame, so that slips made of ordinary elements can follow their knots. */
  readonly onFrame?: (frame: ThreadFrame) => void;
}
export interface Thread {
  readonly follow: (route: Route) => void;
  readonly pull: () => void;
  /** Takes hold of the frayed end, moves it, or lets it go with null. */
  readonly hold: (point: Point | null) => void;
  readonly pluck: (along: number, speed: number) => void;
  /** Bends the frayed end towards a pointer that is near it. */
  readonly lean: (amount: number) => void;
  /** Lays a new cord, after a change of size or for a new journey. */
  readonly lay: (shape: ThreadShape, route: Route) => void;
  readonly skipRunIn: () => void;
  /** Goes to the end of whatever is moving, for a thread that nobody can see. */
  readonly rest: () => void;
  readonly at: (along: number) => Point;
  readonly end: () => Point;
  readonly quality: () => QualityName;
  readonly asleep: () => boolean;
  readonly stop: () => void;
}

const TICK_MS = 1000 / 60;
const MOST_TICKS = 3;
const MOST_DENSE = 2;

const browserClock: Clock = {
  request: (draw) => requestAnimationFrame(draw),
  cancel: (id) => cancelAnimationFrame(id),
};

const placeSlips = (state: ThreadState): SlipPlace[] =>
  state.knots.map((knot) => {
    const { spec, slip } = knot;
    const { x, y } = knotFoot(state, knot);
    const { drift, fall, sway } = slip;
    return { id: spec.id, x, y, drift, fall, turn: sway, gone: fall >= state.shape.floor };
  });

/** How many whole ticks a frame is worth. What is left over is carried to the next one. */
export const ticksDue = (owed: number, frameMs: number) => {
  const total = owed + frameMs / TICK_MS;
  const due = clamp(Math.round(total), 0, MOST_TICKS);
  return { due, owed: clamp(total - due, -0.5, 0.5) };
};

/** Matches the canvas to its box and returns a surface measured in CSS pixels. */
const fitCanvas = (canvas: HTMLCanvasElement, density: number) => {
  const surface = canvas.getContext('2d');
  const width = Math.round(canvas.clientWidth * density);
  const height = Math.round(canvas.clientHeight * density);
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  surface?.setTransform(density, 0, 0, density, 0, 0);
  surface?.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  return surface;
};

interface Engine {
  readonly read: () => ThreadState;
  readonly change: (next: ThreadState) => void;
  readonly quality: () => Quality;
  readonly asleep: () => boolean;
  readonly stop: () => void;
}

/** Draws while the state moves, and sleeps when it is still. */
const createEngine = (canvas: HTMLCanvasElement, options: ThreadOptions): Engine => {
  const { clock = browserClock, random = Math.random, inks = readInks(canvas) } = options;
  let state = freshThread(options.shape, options.motion === 'run-in' ? 0 : 1);
  let quality = FULL;
  let frame: number | null = null;
  let last: number | null = null;
  let owed = 0;

  const draw = (detail: Quality) => {
    const density = isSharp(detail) ? Math.min(devicePixelRatio, MOST_DENSE) : 1;
    const surface = fitCanvas(canvas, density);
    if (surface) paintThread(surface, inks, state, hasTwist(detail) ? 'twisted' : 'plain');
    options.onFrame?.({ slips: placeSlips(state), end: endPoint(state), pulled: state.pulled });
  };
  const step = (now: number) => {
    const frameMs = last === null ? TICK_MS : now - last;
    if (last !== null && state.run === 1) quality = judgeFrame(quality, frameMs);
    last = now;
    const ticks = ticksDue(owed, frameMs);
    owed = ticks.owed;
    for (let count = 0; count < ticks.due; count++) state = tick(state, random);
    if (!hasFibres(quality)) state = { ...state, fibres: [] };
    if (state.motion > STILL_BELOW) {
      draw(quality);
      frame = clock.request(step);
      return;
    }
    // The picture that stays on the screen is always drawn in full: one frame of it costs nothing.
    draw(FULL);
    quality = recover(quality);
    frame = null;
    last = null;
  };
  return {
    read: () => state,
    change: (next) => {
      state = next;
      frame ??= clock.request(step);
    },
    quality: () => quality,
    asleep: () => frame === null,
    stop: () => {
      if (frame !== null) clock.cancel(frame);
      frame = null;
    },
  };
};

/** Shows each end state at once, with a short crossfade in place of the movement. */
const showEnds = (canvas: HTMLCanvasElement, engine: Engine): Engine => ({
  ...engine,
  change: (next) => {
    canvas.animate([{ opacity: 0 }, { opacity: 1 }], 240);
    engine.change(settled(next));
  },
});

export const createThread = (canvas: HTMLCanvasElement, options: ThreadOptions): Thread => {
  const still = options.motion === 'still';
  const moving = createEngine(canvas, options);
  const engine = still ? showEnds(canvas, moving) : moving;
  const { read, change } = engine;
  const update = (next: ThreadState) => {
    if (next !== read()) change(next);
  };

  change(read());
  return {
    follow: (route) => update(followRoute(read(), route)),
    pull: () => update(pullStraight(read())),
    hold: (point) => update(holdAt(read(), point && offOf(read().shape.axis, point))),
    pluck: (along, speed) => {
      if (!still) change(pluckAt(read(), along, speed));
    },
    lean: (amount) => update(leanTo(read(), amount)),
    lay: (shape, route) => change(settled(followRoute(freshThread(shape, 1), route))),
    skipRunIn: () => update(skipRunIn(read())),
    rest: () => {
      if (!engine.asleep()) change(settled(read()));
    },
    at: (along) => cordPoint(read(), along),
    end: () => endPoint(read()),
    quality: () => nameOf(engine.quality()),
    asleep: engine.asleep,
    stop: engine.stop,
  };
};
