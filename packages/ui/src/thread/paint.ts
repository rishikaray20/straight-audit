// Draws a thread state on a canvas, from the shadow up. It decides nothing about movement.
import { type Fibre, strengthOf } from './fibres.ts';
import type { DeepPoint, Point } from './geometry.ts';
import type { Inks } from './inks.ts';
import { crossingsOf, GRIP, overhand, STAND_OFF } from './knot.ts';
import { crossingCord, type Detail, fray, hair, type Layer, lyingCord } from './ply.ts';
import { cordPoint, cordRun, type ThreadState, type TiedKnot } from './state.ts';

export type Surface = CanvasRenderingContext2D;

const SHADOW_STRENGTH = 0.5;
/** Below this a knot is only a bulge, and the plain cord is drawn through it. */
const SMALLEST_KNOT = 3;

const paintLayer = (surface: Surface, inks: Inks, layer: Layer, runs: readonly (readonly Point[])[]) => {
  surface.strokeStyle = inks[layer.ink];
  surface.lineWidth = layer.width;
  surface.lineCap = layer.cap;
  surface.lineJoin = 'round';
  surface.globalAlpha = layer.ink === 'shadow' ? SHADOW_STRENGTH : 1;
  surface.beginPath();
  for (const run of runs) layer.trace(surface, run);
  surface.stroke();
  surface.globalAlpha = 1;
};

export const paintCord = (
  surface: Surface,
  inks: Inks,
  layers: readonly Layer[],
  runs: readonly (readonly Point[])[],
) => {
  for (const layer of layers) paintLayer(surface, inks, layer, runs);
};

const tiedKnots = ({ knots, run }: ThreadState) =>
  run < 1 ? [] : knots.filter(({ radius }) => radius > SMALLEST_KNOT);

const knotPath = (state: ThreadState, knot: TiedKnot): DeepPoint[] => {
  const { axis } = state.shape;
  const { along } = knot.spec;
  const grip = knot.radius * GRIP;
  const [left, right] = [cordPoint(state, along - grip), cordPoint(state, along + grip)];
  const lift = knot.radius * STAND_OFF;
  const centre = axis === 'across' ? { x: along, y: right.y - lift } : { x: right.x + lift, y: along };
  const turn = knot.turn + (axis === 'across' ? 0 : Math.PI / 2);
  return overhand(axis, { centre, radius: knot.radius, turn }, { left, right });
};

/** The whole cord as one line, through each of its knots. */
export const threadPath = (state: ThreadState, reach: number): DeepPoint[] => {
  const path: DeepPoint[] = [];
  let from = state.shape.from;
  const lay = (to: number) => {
    for (const point of cordRun(state, from, to)) path.push({ ...point, z: 0 });
  };
  for (const knot of tiedKnots(state)) {
    lay(knot.spec.along - knot.radius * GRIP);
    path.push(...knotPath(state, knot));
    from = knot.spec.along + knot.radius * GRIP;
  }
  lay(reach);
  return path;
};

const paintFray = (surface: Surface, inks: Inks, state: ThreadState, end: Point) => {
  const { axis, weight } = state.shape;
  const across = axis === 'across';
  const hairs = fray(end, across ? 1 : 0, across ? 0 : 1, weight, across ? state.lean : -state.lean);
  hairs.forEach((run, index) => {
    paintLayer(surface, inks, hair(weight, index % 2 === 0 ? 'edge' : 'thread'), [run]);
  });
};

const paintFibres = (surface: Surface, inks: Inks, fibres: readonly Fibre[]) => {
  surface.strokeStyle = inks.thread;
  surface.lineWidth = 1.7;
  surface.lineCap = 'round';
  for (const fibre of fibres) {
    surface.globalAlpha = strengthOf(fibre);
    surface.beginPath();
    surface.moveTo(fibre.x, fibre.y);
    surface.lineTo(fibre.x + Math.cos(fibre.angle) * fibre.length, fibre.y + Math.sin(fibre.angle) * fibre.length);
    surface.stroke();
  }
  surface.globalAlpha = 1;
};

const easeOut = (share: number) => 1 - (1 - share) ** 3;

export const paintThread = (surface: Surface, inks: Inks, state: ThreadState, detail: Detail) => {
  const { from, to, weight } = state.shape;
  const path = threadPath(state, from + (to - from) * easeOut(state.run));
  const end = path.at(-1);
  if (!end) return;
  paintCord(surface, inks, lyingCord(weight, detail), [path]);
  for (const { points, after } of crossingsOf(path))
    paintCord(surface, inks, crossingCord(weight, detail, after), [points]);
  paintFray(surface, inks, state, end);
  paintFibres(surface, inks, state.fibres);
};
