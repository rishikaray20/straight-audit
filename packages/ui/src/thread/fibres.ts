// Short strokes that puff out of a knot as it slips free, and are gone within a second.
import type { Point } from './geometry.ts';

export interface Fibre extends Point {
  readonly vx: number;
  readonly vy: number;
  readonly angle: number;
  readonly spin: number;
  readonly length: number;
  /** Ticks left. */
  readonly life: number;
}

export const FIBRES_A_KNOT = 26;
const LONGEST_LIFE = 58;
const FADE_OVER = 24;

export const puff = (from: Point, random: () => number): Fibre[] =>
  Array.from({ length: FIBRES_A_KNOT }, () => {
    const angle = random() * Math.PI * 2;
    const speed = 2 + random() * 6;
    return {
      x: from.x,
      y: from.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.5,
      angle,
      spin: (random() - 0.5) * 0.3,
      length: 5 + random() * 8,
      life: LONGEST_LIFE - Math.floor(random() * 26),
    };
  });

const driftOne = (fibre: Fibre): Fibre => ({
  ...fibre,
  x: fibre.x + fibre.vx * 0.94,
  y: fibre.y + fibre.vy * 0.94 + 0.05,
  vx: fibre.vx * 0.94,
  vy: fibre.vy * 0.94 + 0.05,
  angle: fibre.angle + fibre.spin,
  life: fibre.life - 1,
});

export const drift = (fibres: readonly Fibre[]): Fibre[] => fibres.map(driftOne).filter(({ life }) => life > 0);
export const strengthOf = ({ life }: Fibre) => Math.min(1, life / FADE_OVER);
