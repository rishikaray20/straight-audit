import { CordDrawing, type DeepPoint, fray, hair, lyingCord, type Point, toPath } from '@straight-audit/ui';

const WEIGHT = 12;
const WIDTH = 1240;
const LINE = 90;
const LAYERS = lyingCord(WEIGHT);
const SAMPLES = 40;

/** One half of the cord. It lies flat at the edge of the page and droops where it broke. */
const half = (from: number, to: number, droop: number): DeepPoint[] =>
  Array.from({ length: SAMPLES + 1 }, (_, step) => {
    const share = step / SAMPLES;
    return { x: from + (to - from) * share, y: LINE + droop * share ** 3, z: 0 };
  });

const HALVES = [half(-20, 560, 46), half(WIDTH + 20, 690, 30)];

const Fray = ({ run }: { readonly run: readonly Point[] }) => {
  const [before, end] = run.slice(-2);
  if (!before || !end) return null;
  const length = Math.hypot(end.x - before.x, end.y - before.y);
  const hairs = fray(end, (end.x - before.x) / length, (end.y - before.y) / length, WEIGHT);
  return (
    <g class="cord">
      {(['edge', 'thread'] as const).map((ink, odd) => {
        const layer = hair(WEIGHT, ink);
        const own = hairs.filter((_, index) => index % 2 === odd);
        return (
          <path
            key={ink}
            class={`cord-${ink}`}
            d={toPath(layer, own)}
            stroke-width={layer.width}
            stroke-linecap="round"
          />
        );
      })}
    </g>
  );
};

export const SnappedCord = () => (
  <svg viewBox={`0 0 ${WIDTH} 200`} aria-hidden="true">
    {HALVES.map((run, index) => (
      <g key={index}>
        <CordDrawing path={run} weight={WEIGHT} layers={LAYERS} />
        <Fray run={run} />
      </g>
    ))}
  </svg>
);
