import { type Change, type Dossier, journeysOf, refIn } from '../contract/index.ts';
import { plain } from '../ledger/words.ts';
import { firstOf, observationsOf } from './journeys.ts';

/** Countdowns show whole seconds, some whole minutes, and pages take time to load. */
const SLACK_MS = 60_000;

interface Deadline {
  /** Milliseconds since 1970, from the time on the browser's clock plus the time left. */
  readonly at: number;
  readonly text: string;
  readonly ref: string;
}
type Deadlines = ReadonlyMap<string, Deadline>;

/** Only looks under a true clock count, since a moved clock moves the deadline with it. */
const fromReadings = (dossier: Dossier): Deadlines =>
  firstOf(
    journeysOf(dossier).flatMap(({ purpose, timerReadings }) =>
      timerReadings.flatMap(({ id, timer, seenAt, shiftMs, remainingMs, text }) =>
        remainingMs === null || shiftMs !== 0
          ? []
          : [[timer, { at: Date.parse(seenAt) + remainingMs, text, ref: refIn(purpose, id) }] as const],
      ),
    ),
  );

const withoutDigits = (text: string) => plain(text).replace(/\p{Nd}+/gu, '#');

const fromPages = (dossier: Dossier): Deadlines =>
  firstOf(
    observationsOf(dossier).flatMap(({ seen, ref }) =>
      seen.timers.map(
        ({ id, text, remainingMs }) =>
          [
            `${seen.path} ${withoutDigits(text)}`,
            { at: Date.parse(seen.at) + remainingMs, text, ref: ref(id) },
          ] as const,
      ),
    ),
  );

/** How far each deadline moved between two packs. `after` is that distance: positive when it is later now. */
export const timerChanges = (before: Dossier, after: Dossier): Change[] => {
  const readings = [fromReadings(before), fromReadings(after)] as const;
  const [then, now] = readings.every(({ size }) => size > 0) ? readings : [fromPages(before), fromPages(after)];
  return [...now].flatMap(([key, { at, text, ref }]): Change[] => {
    const known = then.get(key);
    if (!known || Math.abs(at - known.at) <= SLACK_MS) return [];
    const moved = { after: at - known.at, unit: 'ms' as const, beforeRef: known.ref, afterRef: ref };
    return [{ kind: 'deadline-moved', pattern: 'false-urgency', label: text, breaks: false, ...moved }];
  });
};
