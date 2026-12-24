import { CORD } from './cord-down.ts';
import { hangCord } from './hanging-cord.tsx';
import './still-cord.css';

/** What the cord is doing when there is no journey to follow. */
export type Pose = 'hanging' | 'asking' | 'short' | 'snapped' | 'unsewn';

interface Piece {
  /** Whole pieces come from above the panel. A fallen one is cut at both ends. */
  readonly kind: 'whole' | 'short' | 'fallen';
  readonly loop?: true;
}
const PIECES: Readonly<Record<Pose, readonly Piece[]>> = {
  hanging: [{ kind: 'whole' }],
  asking: [{ kind: 'whole', loop: true }],
  short: [{ kind: 'short' }],
  snapped: [{ kind: 'short' }, { kind: 'fallen' }],
  unsewn: [],
};

/** Pairs of stitch holes with no thread in them. */
const Holes = () => (
  <svg class="still-holes" viewBox="0 0 84 360" width={84} height={360} aria-hidden="true">
    {Array.from({ length: 5 }, (_, pair) => (
      <g key={pair}>
        <circle cx={CORD.base} cy={40 + pair * 62} r={4} />
        <circle cx={CORD.base} cy={76 + pair * 62} r={4} />
      </g>
    ))}
  </svg>
);

export const StillCord = ({ pose }: { readonly pose: Pose }) => (
  <div class="still" aria-hidden="true">
    {pose === 'unsewn' && <Holes />}
    {PIECES[pose].map(({ kind, loop }) => (
      <div key={kind} class="still-piece" data-piece={kind} ref={(piece) => (piece ? hangCord(piece) : undefined)}>
        <svg class="hang-cord" aria-hidden="true" />
        {loop && <span class="still-loop" data-key="loop" data-level={0} data-tie="loop" />}
      </div>
    ))}
  </div>
);
