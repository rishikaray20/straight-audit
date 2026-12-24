// The cord as a row of points held together by pins. Points keep their place along the run and move
// only to the side, which is all a taut cord does. Nothing here knows about time or a canvas.
import { at, clamp } from './geometry.ts';

export const POINT_LIMIT = 110;

export interface Cord {
  readonly from: number;
  readonly spacing: number;
  /** Sideways position of each point now, and one tick ago. Changed in place by `stepCord`. */
  readonly off: Float64Array;
  readonly before: Float64Array;
}
/** Point index to the sideways position it is held at. */
export type Pins = ReadonlyMap<number, number>;

export interface Tension {
  /** How far the cord sinks between pins on each tick. */
  readonly sag: number;
  /** How strongly a point follows its neighbours, from 0 to 1. */
  readonly pullTogether: number;
}
export const SLACK: Tension = { sag: 0.055, pullTogether: 0.5 };
/** A cord that hangs straight down has nowhere to sag. */
export const HANGING: Tension = { sag: 0, pullTogether: 0.5 };
export const TAUT: Tension = { sag: 0, pullTogether: 0.22 };

const KEEP_SPEED = 0.955;
const ROUNDS = 24;
const PIN_GRIP = 0.35;

export const layCord = (from: number, to: number, off: number, points = POINT_LIMIT): Cord => {
  const count = clamp(Math.round(points), 2, POINT_LIMIT);
  return {
    from,
    spacing: (to - from) / (count - 1),
    off: new Float64Array(count).fill(off),
    before: new Float64Array(count).fill(off),
  };
};

export const alongAt = (cord: Cord, index: number) => cord.from + index * cord.spacing;
export const nearestPoint = (cord: Cord, along: number) =>
  clamp(Math.round((along - cord.from) / cord.spacing), 0, cord.off.length - 1);

const carryOn = ({ off, before }: Cord, sag: number) => {
  for (let index = 0; index < off.length; index++) {
    const now = at(off, index);
    const speed = (now - at(before, index)) * KEEP_SPEED;
    before[index] = now;
    off[index] = now + speed + sag;
  }
};

const hold = ({ off }: Cord, pins: Pins) => {
  for (const [index, wanted] of pins) off[index] = at(off, index) + (wanted - at(off, index)) * PIN_GRIP;
};

const drawTogether = ({ off }: Cord, pins: Pins, share: number) => {
  for (let index = 1; index < off.length - 1; index++) {
    if (pins.has(index)) continue;
    const now = at(off, index);
    off[index] = now + ((at(off, index - 1) + at(off, index + 1)) / 2 - now) * share;
  }
};

/** Moves the cord on by one tick of 1/60 of a second. */
export const stepCord = (cord: Cord, pins: Pins, tension: Tension) => {
  carryOn(cord, tension.sag);
  for (let round = 0; round < ROUNDS; round++) {
    hold(cord, pins);
    drawTogether(cord, pins, tension.pullTogether);
  }
};

/** The furthest any point moved in the last tick. */
export const restlessness = ({ off, before }: Cord): number => {
  let most = 0;
  for (let index = 0; index < off.length; index++) most = Math.max(most, Math.abs(at(off, index) - at(before, index)));
  return most;
};

const PLUCK_REACH = 9;
const PLUCK_LIMIT = 9;

/** Gives the points around one place a push, strongest in the middle. Pinned points do not move. */
export const pluck = (cord: Cord, pins: Pins, along: number, speed: number) => {
  const middle = nearestPoint(cord, along);
  const push = clamp(speed, -PLUCK_LIMIT, PLUCK_LIMIT);
  for (let step = -PLUCK_REACH; step <= PLUCK_REACH; step++) {
    const index = middle + step;
    if (index < 0 || index >= cord.off.length || pins.has(index)) continue;
    cord.before[index] = at(cord.before, index) - push * Math.cos((step / PLUCK_REACH) * (Math.PI / 2));
  }
};

/** Sends one wave down the whole cord, as when it snaps tight. */
export const ring = (cord: Cord, height: number) => {
  const last = cord.off.length - 1;
  for (let index = 0; index <= last; index++)
    cord.before[index] = at(cord.off, index) + Math.sin((index / last) * Math.PI * 3) * height;
};

/** Puts the cord where it would end up, for people who asked for less movement. */
export const settle = (cord: Cord, pins: Pins, tension: Tension, ticks = 600) => {
  for (let tick = 0; tick < ticks; tick++) stepCord(cord, pins, tension);
  cord.before.set(cord.off);
};
