import { formatRupees } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { FittedAmount } from '../report/fitted-amount.tsx';
import { importance, type JourneyMark, type JourneyStop, levelsWithin } from '../report/journey-thread.ts';
import { CORD } from './cord-down.ts';
import { hangCord } from './hanging-cord.tsx';
import './hanging-thread.css';

/** More than this and the panel is a list, not a thread. The report has all of them. */
const MOST_STOPS = 6;
const MOST_MARKS = 4;
/** What the narrowest panel leaves beside the cord. */
const MARK_ROOM = { largest: 34, room: 236 };

interface EntryProps {
  readonly mark: JourneyMark;
  readonly level: number;
}

const MarkEntry = ({ mark: { id, strength, amount, label, by }, level }: EntryProps) => (
  <li class="hang-mark" data-key={id} data-level={level} data-tie={strength === 'found' ? 'knot' : 'loop'}>
    {amount !== null && (
      <p class="hang-amount">
        <FittedAmount value={amount} as="added" {...MARK_ROOM} />
      </p>
    )}
    <p class="hang-label">{label}</p>
    <p class="hang-by">{by}</p>
  </li>
);

interface StopEntryProps {
  readonly stop: JourneyStop;
  readonly before: number;
  readonly after: number;
}

const keepMost = (marks: readonly JourneyMark[]) => {
  const kept = [...marks].sort((left, right) => importance(right) - importance(left)).slice(0, MOST_MARKS);
  return marks.filter((mark) => kept.includes(mark));
};

const More = ({ count }: { readonly count: number }) =>
  count === 0 ? null : <p class="hang-more">{count === 1 ? say('panel.more.one') : say('panel.more', { count })}</p>;

/** The step, then what was tied on there. The cord moves over at the first knot, or at the name itself. */
const StopEntry = ({ stop, before, after }: StopEntryProps) => {
  const marks = keepMost(stop.marks);
  return (
    <li class="hang-stop">
      <p class="hang-name" data-key={`stop-${stop.at}`} data-level={marks.length > 0 ? before : after}>
        <span>{say(`stage.${stop.stage}`)}</span>
        {stop.total !== null && <b>{formatRupees(stop.total)}</b>}
      </p>
      {marks.length > 0 && (
        <ul>
          {marks.map((mark) => (
            <MarkEntry key={mark.id} mark={mark} level={after} />
          ))}
        </ul>
      )}
      <More count={stop.marks.length - marks.length} />
    </li>
  );
};

const Earlier = ({ count }: { readonly count: number }) =>
  count === 0 ? null : (
    <li class="hang-earlier">{count === 1 ? say('panel.earlier.one') : say('panel.earlier', { count })}</li>
  );

/** The journey so far, running down the panel, newest step last and always in sight. */
export const HangingThread = ({ stops }: { readonly stops: readonly JourneyStop[] }) => {
  const { start, levels } = levelsWithin(
    stops.map(({ total }) => total),
    CORD.reach,
  );
  const earlier = Math.max(0, stops.length - MOST_STOPS);
  return (
    // biome-ignore lint/a11y/useSemanticElements: it is a part of the panel that scrolls, not a section of a page
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a part that scrolls has to be reachable by key
    <div class="hang-room" role="region" aria-label={say('panel.steps')} tabIndex={0}>
      <div
        class="hang"
        data-start={levels[earlier - 1] ?? start}
        // A new function each time, so the cord is drawn again after every change to the list.
        ref={(host) => (host ? hangCord(host) : undefined)}
      >
        <svg class="hang-cord" aria-hidden="true" />
        <ol class="hang-stops">
          <Earlier count={earlier} />
          {stops.slice(earlier).map((stop, index) => (
            <StopEntry
              key={stop.at}
              stop={stop}
              before={levels[earlier + index - 1] ?? start}
              after={levels[earlier + index] ?? start}
            />
          ))}
        </ol>
      </div>
    </div>
  );
};
