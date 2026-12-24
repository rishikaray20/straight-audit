import { CordDrawing } from '../../parts/cord-drawing.tsx';
import { GRIP, trefoil } from '../../thread/knot.ts';
import { lyingCord } from '../../thread/ply.ts';
import { cordAcross, type Turn } from '../cord-across.ts';
import type { JourneyMark, JourneyStop } from '../journey-thread.ts';
import { levelsWithin } from '../journey-thread.ts';

const WIDTH = 380;
const HEIGHT = 120;
const WEIGHT = 7;
const RADIUS = 14;
const HALF = GRIP * RADIUS;
const LOW = 78;
const REACH = 30;
/** Where the cord that goes round the short way crosses, and where the book is tied. */
const TIED_AT = 316;
const FIRST = 34;
const LAYERS = lyingCord(WEIGHT);
/** As many knots as can be told apart on a cover. The words beside it have the real number. */
const MOST_KNOTS = 6;

interface Tied {
  readonly start: number;
  readonly knots: readonly Knotted[];
}
interface Knotted {
  readonly mark: JourneyMark;
  readonly level: number;
}

const knotsOf = (stops: readonly JourneyStop[]): Tied => {
  const { start, levels } = levelsWithin(
    stops.map(({ total }) => total),
    REACH,
  );
  const knots = stops
    .flatMap(({ marks }, index) => marks.map((mark) => ({ mark, level: levels[index] ?? 0, index })))
    .sort((left, right) => Number(right.mark.strength === 'found') - Number(left.mark.strength === 'found'))
    .slice(0, MOST_KNOTS)
    .sort((left, right) => left.index - right.index);
  return { start, knots };
};

const turnsOf = ({ start, knots }: Tied): Turn[] => {
  const gap = (TIED_AT - HALF - FIRST) / Math.max(1, knots.length);
  let before = LOW - start;
  return knots.flatMap(({ mark, level }, index) => {
    const x = FIRST + gap * index + HALF;
    const y = LOW - level;
    const slope: Turn[] = y === before ? [] : [{ kind: 'slope', x: x - HALF - 6, half: 6, before, after: y }];
    before = y;
    return [...slope, { kind: mark.strength === 'found' ? 'knot' : 'loop', x, half: HALF, y }];
  });
};

/** The journey's own thread, tied round the cover of its book. */
export const BookThread = ({ stops }: { readonly stops: readonly JourneyStop[] }) => {
  const tied = knotsOf(stops);
  const path = cordAcross(turnsOf(tied), { from: -6, to: WIDTH + 6, start: LOW - tied.start, hold: 'slack' });
  const end = path.at(-1)?.y ?? LOW;
  const knot = trefoil({ centre: { x: TIED_AT, y: end }, radius: RADIUS * 1.25, turn: 0.2 });
  return (
    <svg class="book-thread" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <CordDrawing path={path} weight={WEIGHT} layers={LAYERS} />
      <CordDrawing path={knot} weight={WEIGHT} layers={LAYERS} />
    </svg>
  );
};
