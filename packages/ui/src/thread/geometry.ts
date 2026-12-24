export interface Point {
  readonly x: number;
  readonly y: number;
}
export interface DeepPoint extends Point {
  /** Height above the cloth. The strand with the larger value crosses on top. */
  readonly z: number;
}

/** Which way the cord runs. Everything else speaks of `along` the run and `off` to its side. */
export type Axis = 'across' | 'down';

export const place = (axis: Axis, along: number, off: number): Point =>
  axis === 'across' ? { x: along, y: off } : { x: off, y: along };
export const alongOf = (axis: Axis, { x, y }: Point): number => (axis === 'across' ? x : y);
export const offOf = (axis: Axis, { x, y }: Point): number => (axis === 'across' ? y : x);

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** Reads a number list whose index is known to be inside it, without an assertion. */
export const at = (list: ArrayLike<number>, index: number): number => list[index] ?? 0;
