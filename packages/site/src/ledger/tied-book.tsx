import { formatRupees } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import {
  CordDrawing,
  type DeepPoint,
  lyingCord,
  overhand,
  PrimaryLink,
  QuietButton,
  StitchRow,
} from '@straight-audit/ui';
import { type Story, sayNumber } from '../journey/story.ts';

/** A cover, and where the two rounds of cord cross on it. */
interface CoverSize {
  readonly width: number;
  readonly height: number;
  readonly cross: { readonly x: number; readonly y: number };
  readonly weight: number;
  readonly radius: number;
}
const LYING: CoverSize = { width: 760, height: 420, cross: { x: 560, y: 150 }, weight: 13, radius: 46 };
const STANDING: CoverSize = { width: 340, height: 372, cross: { x: 268, y: 128 }, weight: 10, radius: 33 };
/** How far the cord runs past the cover before it turns under the book. */
const PAST = 7;

const line = (count: number, at: (share: number) => readonly [number, number]) =>
  Array.from({ length: count + 1 }, (_, step) => {
    const [x, y] = at(step / count);
    return { x, y, z: 0 };
  });

/** The cord across and down, and the cord across once more with the knot tied in it, as one path, so
 *  that no joint shows. */
export const tieCords = ({ width, height, cross, radius }: CoverSize) => {
  const across = line(24, (share) => [
    -PAST + (width + PAST * 2) * share,
    cross.y + (radius / 9) * Math.sin(share * Math.PI * 2),
  ]);
  const down = line(18, (share) => [
    cross.x + (radius / 11) * Math.sin(share * Math.PI * 1.6),
    -PAST + (height + PAST * 2) * share,
  ]);
  const half = radius * 1.6;
  const knot = overhand(
    'across',
    { centre: { x: cross.x, y: cross.y - radius * 0.52 }, radius, turn: 0.1 },
    { left: { x: cross.x - half, y: cross.y - 3 }, right: { x: cross.x + half, y: cross.y - 3 } },
  );
  const knotted = [
    ...across.filter(({ x }) => x < cross.x - half - 6),
    ...knot,
    ...across.filter(({ x }) => x > cross.x + half + 6),
  ];
  return { across, down, knotted };
};

type Round = 'down' | 'across' | 'knot';

/** Each round is a picture of its own, so laying it on only moves pictures and draws nothing again. */
const Tie = ({ size }: { readonly size: CoverSize }) => {
  const { across, down, knotted } = tieCords(size);
  const layers = lyingCord(size.weight);
  const round = (name: Round, path: readonly DeepPoint[]) => (
    <div class="tie" data-round={name}>
      <div class="tie-in">
        <svg viewBox={`0 0 ${size.width} ${size.height}`} role="presentation">
          <CordDrawing path={path} weight={size.weight} layers={layers} />
        </svg>
      </div>
    </div>
  );
  return (
    <div class="ties" style={{ '--line': size.cross.y / size.height }} aria-hidden="true">
      {round('down', down)}
      {round('across', across)}
      {round('knot', knotted)}
    </div>
  );
};

/** The button that was pressed has gone, so the reader is taken to what came in its place. */
const takeFocus = (heading: HTMLElement | null) => heading?.focus();

interface TiedBookProps {
  readonly story: Story;
  readonly tested: number;
  readonly loose: number;
  readonly total: number;
  readonly onUntie: () => void;
  readonly installAt: string;
  readonly wide: boolean;
}

/** The book shut and tied both ways, which is how an audit ends. */
export const TiedBook = ({ story, tested, loose, total, onUntie, installAt, wide }: TiedBookProps) => (
  <div class="tied">
    <div class="cover" data-look={wide ? 'lying' : 'standing'}>
      <StitchRow tested={tested} total={total} label={say('book.count', { tested, loose })} />
      <Tie size={wide ? LYING : STANDING} />
      <div class="cover-words">
        <h2 tabIndex={-1} ref={takeFocus}>
          {say('book.tied')}
        </h2>
        <p>{say('book.explained', { amount: formatRupees(story.added), loose: sayNumber(loose) })}</p>
        <p>{say('book.demo')}</p>
      </div>
    </div>
    <div class="tied-next">
      <PrimaryLink label={say('site.install')} href={installAt} />
      <QuietButton label={say('book.untie')} onPress={onUntie} />
    </div>
  </div>
);
