import type { Point } from '../thread/geometry.ts';
import { fray } from '../thread/ply.ts';
import './cord-end.css';

interface CordEndProps {
  readonly end: Point;
  readonly weight: number;
  /** Radians, 0 pointing right. */
  readonly turn?: number;
}

const pathOf = (hairs: readonly (readonly Point[])[]) =>
  hairs.map((hair) => `M${hair.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`).join('');

/** The frayed end of a cord. Goes inside an `svg`, after the cord it belongs to, whose shadow would fall on it. */
export const CordEnd = ({ end, weight, turn = 0 }: CordEndProps) => {
  const path = pathOf(fray(end, Math.cos(turn), Math.sin(turn), weight));
  return (
    <g class="cord-end">
      <path class="cord-end-outline" d={path} stroke-width={weight * 0.62} />
      <path class="cord-end-hairs" d={path} stroke-width={weight * 0.32} />
    </g>
  );
};
