// How a two-ply cord looks, as layers of plain strokes. A canvas and an SVG path both accept them, so
// the cord in the live thread, in a mark and in the preview image is the same cord.
import type { Point } from './geometry.ts';

/** The part of a canvas context that a path needs. */
export interface Pen {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
}

export const INKS = ['shadow', 'outline', 'edge', 'thread', 'twist'] as const;
export type Ink = (typeof INKS)[number];

export interface Layer {
  readonly ink: Ink;
  readonly width: number;
  readonly cap: 'butt' | 'round';
  readonly trace: (pen: Pen, run: readonly Point[]) => void;
}

const line =
  (dx: number, dy: number): Layer['trace'] =>
  (pen, run) => {
    run.forEach((point, index) => {
      if (index === 0) pen.moveTo(point.x + dx, point.y + dy);
      else pen.lineTo(point.x + dx, point.y + dy);
    });
  };

/** One short curved mark across the cord. Its lean is what makes two plies look wound together. */
const mark = (pen: Pen, x: number, y: number, ux: number, uy: number, weight: number) => {
  const half = weight * 0.42;
  const lean = weight * 0.32;
  const near = { x: x - ux * lean + uy * half, y: y - uy * lean - ux * half };
  const far = { x: x + ux * lean - uy * half, y: y + uy * lean + ux * half };
  pen.moveTo(near.x, near.y);
  pen.quadraticCurveTo(x + (ux * lean) / 2, y + (uy * lean) / 2, far.x, far.y);
};

const twistMarks =
  (weight: number, after: number): Layer['trace'] =>
  (pen, run) => {
    const pitch = weight * 0.58;
    let next = pitch - ((after + pitch / 2) % pitch);
    run.forEach((to, index) => {
      const from = run[index - 1];
      if (!from) return;
      const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const ux = (to.x - from.x) / length;
      const uy = (to.y - from.y) / length;
      for (; next < length; next += pitch) mark(pen, from.x + ux * next, from.y + uy * next, ux, uy, weight);
      next -= length;
    });
  };

const body = (weight: number, cap: Layer['cap']): Layer[] => [
  { ink: 'edge', width: weight, cap, trace: line(0, 0) },
  { ink: 'thread', width: weight * 0.74, cap, trace: line(0, -weight * 0.1) },
];
const shadow = (weight: number): Layer => ({
  ink: 'shadow',
  width: weight + 2,
  cap: 'round',
  trace: line(weight * 0.2, weight * 0.95),
});
const outline = (weight: number, cap: Layer['cap']): Layer => ({
  ink: 'outline',
  width: weight + Math.max(2, weight * 0.4),
  cap,
  trace: line(0, 0),
});

export type Detail = 'twisted' | 'plain';
const marks = (weight: number, detail: Detail, after: number): Layer[] =>
  detail === 'plain'
    ? []
    : [{ ink: 'twist', width: Math.max(1, weight * 0.14), cap: 'butt', trace: twistMarks(weight, after) }];

/** A cord lying on the cloth. */
export const lyingCord = (weight: number, detail: Detail = 'twisted'): Layer[] => [
  shadow(weight),
  ...body(weight, 'round'),
  ...marks(weight, detail, 0),
];
/** A cord drawn on paper, where its pale colour needs an outline to be seen. */
export const inkedCord = (weight: number): Layer[] => [
  outline(weight, 'round'),
  ...body(weight, 'round'),
  ...marks(weight, 'twisted', 0),
];
/** The piece of a cord that crosses over another. `after` is the length of cord before it. */
export const crossingCord = (weight: number, detail: Detail, after: number): Layer[] => [
  outline(weight, 'butt'),
  ...body(weight, 'butt'),
  ...marks(weight, detail, after),
];
/** A single strand of the frayed end. */
export const hair = (weight: number, ink: Ink): Layer => ({
  ink,
  width: Math.max(1.6, weight * 0.27),
  cap: 'round',
  trace: line(0, 0),
});

const FRAY = [-3, -2, -1, 0, 1, 2, 3] as const;

/** The loose fibres at the cut end. `lean` bends them towards a pointer. `ux, uy` is where the cord points. */
export const fray = (end: Point, ux: number, uy: number, weight: number, lean = 0): Point[][] =>
  FRAY.map((step) => {
    const reach = weight * (3.2 - Math.abs(step) * 0.12);
    const spread = step * weight * 0.52 + lean;
    const point = (share: number): Point => {
      const run = reach * share;
      const side = step * weight * 0.12 + spread * share * share;
      return { x: end.x + ux * run - uy * side, y: end.y + uy * run + ux * side };
    };
    return [0, 0.25, 0.5, 0.75, 1].map(point);
  });

const round = (value: number) => Math.round(value * 100) / 100;

/** Writes one layer of a run as SVG path data. */
export const toPath = (layer: Layer, runs: readonly (readonly Point[])[]): string => {
  const parts: string[] = [];
  const pen: Pen = {
    moveTo: (x, y) => parts.push(`M${round(x)} ${round(y)}`),
    lineTo: (x, y) => parts.push(`L${round(x)} ${round(y)}`),
    quadraticCurveTo: (cx, cy, x, y) => parts.push(`Q${round(cx)} ${round(cy)} ${round(x)} ${round(y)}`),
  };
  for (const run of runs) layer.trace(pen, run);
  return parts.join('');
};
