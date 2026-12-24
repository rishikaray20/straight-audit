// An overhand knot: a trefoil curve cut open at its lowest point, with both ends led out to the cord.
// The path is one unbroken line, so the cord is drawn through it once. The places where it crosses on
// top are then drawn again, which crosses the strands correctly without a join showing anywhere.
import { type Axis, alongOf, type DeepPoint, mix, offOf, type Point, place } from './geometry.ts';

export interface KnotShape {
  readonly centre: Point;
  readonly radius: number;
  /** Radians the knot is turned by. */
  readonly turn: number;
}
export interface KnotEnds {
  readonly left: Point;
  readonly right: Point;
}

const SAMPLES = 72;
const SQUASH = 0.9;
/** The lowest point of the curve, where it is cut. */
const CUT = Math.PI;
/** Each end leaves just past its last crossing, so all three crossings stay. */
const LEAVE = 0.68;
const TAIL_SAMPLES = 12;
/** The share of a quarter turn that makes a cubic curve look round. */
const ROUND = 0.56;

/** How far the knot reaches along the cord to each side, and stands off it, for a radius of 1. */
export const GRIP = 1.2;
export const STAND_OFF = 0.62;

const onTrefoil = ({ centre, radius, turn }: KnotShape, angle: number): DeepPoint => {
  const x = Math.sin(angle) + 2 * Math.sin(2 * angle);
  const y = (2 * Math.cos(2 * angle) - Math.cos(angle)) * SQUASH;
  const scale = radius / 3;
  return {
    x: centre.x + (x * Math.cos(turn) - y * Math.sin(turn)) * scale,
    y: centre.y + (x * Math.sin(turn) + y * Math.cos(turn)) * scale,
    z: -Math.sin(3 * angle),
  };
};

const sweep = (shape: KnotShape, from: number, to: number): DeepPoint[] =>
  Array.from({ length: SAMPLES + 1 }, (_, step) => onTrefoil(shape, mix(from, to, step / SAMPLES)));

/** A round lead from the lying cord into the curve, in the direction the curve already has. */
const lead = (axis: Axis, end: Point, join: DeepPoint, next: DeepPoint): DeepPoint[] => {
  const along = alongOf(axis, join) - alongOf(axis, end);
  const off = offOf(axis, join) - offOf(axis, end);
  const length = Math.hypot(join.x - next.x, join.y - next.y) || 1;
  const reach = Math.abs(off) * ROUND;
  const flat = place(axis, alongOf(axis, end) + along * ROUND, offOf(axis, end));
  const bend = {
    x: join.x + ((join.x - next.x) / length) * reach,
    y: join.y + ((join.y - next.y) / length) * reach,
  };
  return Array.from({ length: TAIL_SAMPLES }, (_, step) => {
    const t = step / TAIL_SAMPLES;
    const s = 1 - t;
    const curve = (a: number, b: number, c: number, d: number) =>
      s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
    return { x: curve(end.x, flat.x, bend.x, join.x), y: curve(end.y, flat.y, bend.y, join.y), z: 0 };
  });
};

/** The path of a cord that comes in at `left`, ties one knot and goes out at `right`. */
export const overhand = (axis: Axis, shape: KnotShape, { left, right }: KnotEnds): DeepPoint[] => {
  const path = sweep(shape, CUT + 2 * Math.PI - LEAVE, CUT + LEAVE);
  const [first, second] = path;
  const [before, last] = path.slice(-2);
  if (!first || !second || !before || !last) return [];
  return [...lead(axis, left, first, second), ...path, ...lead(axis, right, last, before).reverse()];
};

/** The closed knot, for places where it sits on its own, such as the tied book. */
export const trefoil = (shape: KnotShape): DeepPoint[] => sweep(shape, 0, 2 * Math.PI);

export interface Crossing {
  readonly points: readonly DeepPoint[];
  /** Length of the path before this piece, so the twist marks on it fall where they already are. */
  readonly after: number;
}
const ON_TOP = 0.3;

/** The pieces of a path that cross over another part of it. */
export const crossingsOf = (path: readonly DeepPoint[]): Crossing[] => {
  const pieces: { points: DeepPoint[]; after: number }[] = [];
  let length = 0;
  let open = false;
  path.forEach((point, index) => {
    const before = path[index - 1];
    if (before) length += Math.hypot(point.x - before.x, point.y - before.y);
    const onTop = point.z > ON_TOP;
    if (onTop && !open) pieces.push({ points: [point], after: length });
    else if (onTop) pieces.at(-1)?.points.push(point);
    open = onTop;
  });
  return pieces;
};
