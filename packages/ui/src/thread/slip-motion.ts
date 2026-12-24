// How a paper slip swings from its knot, and how it falls once the knot is gone.
import { clamp } from './geometry.ts';

export interface SlipMotion {
  /** Radians away from hanging straight. */
  readonly sway: number;
  readonly swayRate: number;
  readonly fall: number;
  readonly fallRate: number;
  readonly drift: number;
}

export const freshSlip = (side: -1 | 1): SlipMotion => ({
  sway: 0.14 * side,
  swayRate: 0,
  fall: 0,
  fallRate: 0,
  drift: 0,
});
export const stillSlip: SlipMotion = { sway: 0, swayRate: 0, fall: 0, fallRate: 0, drift: 0 };

const swing = ({ sway, swayRate }: SlipMotion, jolt: number) => {
  const rate = (swayRate - sway * 0.02 + jolt * 0.002) * 0.965;
  return { sway: sway + rate, swayRate: rate };
};

/** A slip swings, but it never swings so far that it covers its neighbour. */
const WIDEST = 0.14;
export const hangOn = (slip: SlipMotion, jolt: number): SlipMotion => {
  const { sway, swayRate } = swing(slip, clamp(jolt, -3, 3));
  return { ...slip, sway: clamp(sway, -WIDEST, WIDEST), swayRate };
};

/** `floor` is how far it can fall before it has left the picture. */
export const fallAway = (slip: SlipMotion, side: -1 | 1, floor: number): SlipMotion => {
  if (slip.fall >= floor) return slip;
  const fallRate = slip.fallRate + 0.9;
  return {
    ...slip,
    ...swing({ ...slip, swayRate: slip.swayRate + 0.004 * side }, 0),
    fallRate,
    fall: Math.min(floor, slip.fall + fallRate),
    drift: slip.drift + side * 2.2,
  };
};

export const isStill = ({ sway, swayRate }: SlipMotion) => Math.abs(swayRate) < 0.0008 && Math.abs(sway) < 0.01;
