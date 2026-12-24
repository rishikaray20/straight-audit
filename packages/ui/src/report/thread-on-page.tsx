import { formatRupees } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { CordDrawing } from '../parts/cord-drawing.tsx';
import { inkedCord, type Layer, lyingCord } from '../thread/ply.ts';
import { CordEnd } from './cord-end.tsx';
import { FittedAmount } from './fitted-amount.tsx';
import type { JourneyStop } from './journey-thread.ts';
import {
  type AcrossRoom,
  type DrawnMark,
  type DrawnStop,
  type DrawnThread,
  LARGE_AMOUNT,
  layAcross,
} from './thread-across.ts';
import './thread-on-page.css';

/** Where a finding can be found on the page, whatever its own id says. */
export type AnchorOf = (id: string) => string;

const LAPTOP = { side: 48, inset: 26, weight: 10, radius: 24, reach: 84 };
const PHONE = { side: 18, inset: 8, weight: 7, radius: 17, reach: 46 };
/** What is left of an A4 page inside its margins, in CSS pixels. */
const PAPER: AcrossRoom = { width: 687, side: 0, inset: 10, weight: 8, radius: 20, reach: 60 };
const LAPTOP_FROM = 760;

export const roomFor = (width: number): AcrossRoom => ({ width, ...(width >= LAPTOP_FROM ? LAPTOP : PHONE) });

const layersOf = (weight: number): Layer[] => [...lyingCord(weight).slice(0, 1), ...inkedCord(weight)];

const Cord = ({ path, height }: DrawnThread, { width, weight }: AcrossRoom) => (
  <svg class="across-cord" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
    <CordDrawing path={path} weight={weight} layers={layersOf(weight)} />
    <CordEnd end={path.at(-1) ?? { x: 0, y: 0 }} weight={weight} />
  </svg>
);

interface MarkLinkProps {
  readonly drawn: DrawnMark;
  readonly href: string;
  readonly chosen: boolean;
  readonly onChoose: () => void;
}

const MarkLink = ({ drawn, href, chosen, onChoose }: MarkLinkProps) => {
  const { mark, left, top, width, wordsAt, amount, name } = drawn;
  return (
    <a
      class="across-mark"
      href={href}
      aria-current={chosen ? 'true' : undefined}
      onClick={onChoose}
      style={{ left: `${left}px`, top: `${top}px`, width: `${width}px`, paddingTop: `${wordsAt}px` }}
    >
      <span class="unseen">{say(`verdict.${mark.strength}`)}</span>
      {mark.amount !== null && (
        <span class={amount === 'none' ? 'unseen' : 'across-amount'}>
          <FittedAmount value={mark.amount} as="added" largest={LARGE_AMOUNT} room={width} />
        </span>
      )}
      <span class={name === 'none' ? 'unseen' : 'across-name'}>{mark.label}</span>
    </a>
  );
};

const StopName = ({ stop, name, total }: DrawnStop) => (
  <>
    <span class={name === 'none' ? 'unseen' : 'across-stage'}>{say(`stage.${stop.stage}`)}</span>
    {stop.total !== null && (
      <span class={total === 'none' ? 'unseen' : 'across-total'}>{formatRupees(stop.total)}</span>
    )}
  </>
);

interface ThreadOnPageProps {
  readonly stops: readonly JourneyStop[];
  readonly room: AcrossRoom;
  readonly anchorOf: AnchorOf;
  readonly chosen: string | null;
  readonly onChoose: (id: string) => void;
}

const HiddenNote = ({ count }: { readonly count: number }) =>
  count === 0 ? null : (
    <p class="across-hidden">{count === 1 ? say('report.hidden.one') : say('report.hidden', { count })}</p>
  );

const Drawing = ({ stops, room, anchorOf, chosen, onChoose }: ThreadOnPageProps) => {
  const drawn = layAcross(stops, room);
  return (
    <>
      <div class="across" style={{ height: `${drawn.height}px`, width: `${room.width}px` }}>
        {Cord(drawn, room)}
        <ol>
          {drawn.stops.map((stop) => (
            <li key={stop.stop.at}>
              {stop.marks.map((mark) => (
                <MarkLink
                  key={mark.mark.id}
                  drawn={mark}
                  href={anchorOf(mark.mark.id)}
                  chosen={chosen === mark.mark.id}
                  onChoose={() => onChoose(mark.mark.id)}
                />
              ))}
              <p
                class="across-stop"
                style={{ left: `${stop.left}px`, top: `${drawn.stopsAt}px`, width: `${stop.width}px` }}
              >
                {StopName(stop)}
              </p>
            </li>
          ))}
        </ol>
      </div>
      <HiddenNote count={drawn.hidden} />
    </>
  );
};

/** The journey across the page. It is drawn once for the screen and once for the width of A4. */
export const ThreadOnPage = (props: Omit<ThreadOnPageProps, 'room'> & { readonly width: number }) => (
  <section class="across-wrap">
    <h2 class="unseen">{say('report.thread')}</h2>
    <div class="on-screen">
      <Drawing {...props} room={roomFor(props.width)} />
    </div>
    <div class="on-paper">
      <Drawing {...props} room={PAPER} />
    </div>
  </section>
);
