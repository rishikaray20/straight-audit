import { CordDrawing, type DeepPoint, lyingCord } from '@straight-audit/ui';
import type { Point } from './projection.ts';

const WEIGHT = 7;
const SAMPLES = 28;
const LABEL_MIDDLE = 24;
const LAYERS = lyingCord(WEIGHT);

/** A cord that hangs a little as it goes from a row to its label. */
export const cordBetween = (from: Point, to: Point): DeepPoint[] => {
  const reach = Math.max(40, (to.x - from.x) * 0.45);
  return Array.from({ length: SAMPLES + 1 }, (_, step) => {
    const t = step / SAMPLES;
    const s = 1 - t;
    const curve = (a: number, b: number, c: number, d: number) =>
      s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
    return {
      x: curve(from.x, from.x + reach, to.x - reach, to.x),
      y: curve(from.y, from.y + 10, to.y + 14, to.y),
      z: 0,
    };
  });
};

interface CordsProps {
  /** Where each cord leaves its row, and the top of the label it goes to, in the same order. */
  readonly ends: readonly Point[];
  readonly labels: readonly number[];
  readonly labelLeft: number;
  readonly off: readonly boolean[];
}

export const Cords = ({ ends, labels, labelLeft, off }: CordsProps) => (
  <div class="cords" aria-hidden="true">
    <svg class="cords-in" role="presentation">
      {ends.map((end, index) => (
        <g key={index} class="cords-one" data-off={off[index] ? '' : undefined}>
          <ellipse class="cords-hole" cx={end.x} cy={end.y} rx="6" ry="4.4" />
          <CordDrawing
            path={cordBetween(end, { x: labelLeft - 22, y: (labels[index] ?? 0) + LABEL_MIDDLE })}
            weight={WEIGHT}
            layers={LAYERS}
          />
        </g>
      ))}
    </svg>
  </div>
);
