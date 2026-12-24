import type { Verdict } from '@straight-audit/core';
import type { DeepPoint, Point } from '../thread/geometry.ts';
import { overhand } from '../thread/knot.ts';
import { fray, inkedCord } from '../thread/ply.ts';
import { CordDrawing } from './cord-drawing.tsx';
import './mark.css';

const WIDTH = 118;
const HEIGHT = 44;
const WEIGHT = 7;
const LEFT = 5;
const RIGHT = WIDTH - 5;
const MIDDLE = WIDTH / 2;
const LINE = 32;
const FRAY_FROM = 82;
const LAYERS = inkedCord(WEIGHT);

const flat = (x: number): DeepPoint => ({ x, y: LINE, z: 0 });

const knotted = (): DeepPoint[] => {
  const shape = { centre: { x: MIDDLE, y: LINE - 13 }, radius: 21, turn: -0.12 };
  const ends = { left: flat(MIDDLE - 25), right: flat(MIDDLE + 25) };
  return [flat(LEFT), ...overhand('across', shape, ends), flat(RIGHT)];
};

const LOOP_SAMPLES = 40;
/** One turn of a rolling circle: the cord runs on, goes over its own back and runs on again. */
const looped = (): DeepPoint[] => {
  const loop = Array.from({ length: LOOP_SAMPLES + 1 }, (_, step) => {
    const angle = (step / LOOP_SAMPLES) * 2 * Math.PI - Math.PI;
    const onTop = angle > 1.4 && angle < 2.9;
    return {
      x: MIDDLE + 6 * angle - 15 * Math.sin(angle),
      y: LINE - 11.5 * (1 + Math.cos(angle)),
      z: onTop ? 1 : 0,
    };
  });
  return [flat(LEFT), ...loop, flat(RIGHT)];
};

const PATHS: Readonly<Record<Verdict, readonly DeepPoint[]>> = {
  found: knotted(),
  'needs-eyes': looped(),
  straight: [flat(LEFT), flat(RIGHT)],
  'loose-end': [flat(LEFT), flat(FRAY_FROM)],
};

const pathOf = (run: readonly Point[]) => `M${run.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
/** Short enough to stay clear of the words under the mark. */
const HAIRS = fray(flat(FRAY_FROM), 1, 0, WEIGHT * 0.9).map(pathOf);

const Fray = () => (
  <g class="mark-fray">
    <path class="mark-fray-outline" d={HAIRS.join('')} />
    <path class="mark-fray-hairs" d={HAIRS.join('')} />
  </g>
);

const draw = (verdict: Verdict) => (
  <svg class="mark" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} data-verdict={verdict} aria-hidden="true">
    {verdict === 'loose-end' && <Fray />}
    <CordDrawing path={PATHS[verdict]} weight={WEIGHT} layers={LAYERS} />
  </svg>
);
/** Kept, so that a page full of marks does not trace each cord again whenever a filter is chosen. */
const DRAWN: Readonly<Record<Verdict, ReturnType<typeof draw>>> = {
  found: draw('found'),
  'needs-eyes': draw('needs-eyes'),
  straight: draw('straight'),
  'loose-end': draw('loose-end'),
};

interface MarkProps {
  readonly verdict: Verdict;
}

/** The verdict as a piece of thread. The word for it is always beside it, so this is left unannounced. */
export const Mark = ({ verdict }: MarkProps) => DRAWN[verdict];
