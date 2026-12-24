// The arithmetic behind the timer experiments. A deadline is the time a countdown was read plus the time it
// had left. An honest countdown has a fixed deadline by one of two clocks: the browser's, when the page works
// it out, or real time, when the server sends what is left. A deadline that moves by both is not fixed.
import type { TimerReading } from '../../contract/index.ts';
import { THRESHOLDS } from '../thresholds.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The smallest unit a countdown shows. "Ends in 2 hours" stands still for an hour without being false. */
const STEPS: readonly (readonly [RegExp, number])[] = [
  [/\d\s*:\s*\d|(?:\b|\d)sec|\ds\b|सेकंड|सेकेंड/i, SECOND],
  [/(?:\b|\d)min|\dm\b|मिनट/i, MINUTE],
  [/(?:\b|\d)h(?:ou)?rs?\b|\dh\b|\bghant|घंट/i, HOUR],
  [/(?:\b|\d)days?\b|\dd\b|\bdin\b|दिन/i, DAY],
];

const displayStep = ({ text, remainingMs }: TimerReading): number =>
  STEPS.find(([words]) => words.test(text))?.[1] ??
  [DAY, HOUR, MINUTE].find((step) => (remainingMs ?? 1) % step === 0) ??
  SECOND;

const browserTime = ({ seenAt }: TimerReading) => Date.parse(seenAt);
const realTime = (reading: TimerReading) => browserTime(reading) - reading.shiftMs;
const left = ({ remainingMs }: TimerReading) => remainingMs ?? 0;

export const browserDeadline = (reading: TimerReading) => browserTime(reading) + left(reading);
export const realDeadline = (reading: TimerReading) => realTime(reading) + left(reading);

export const tolerance = (first: TimerReading, second: TimerReading): number =>
  THRESHOLDS.timerDelayMs + Math.max(displayStep(first), displayStep(second));

/** How far the deadline moved, by whichever clock is kinder to the page. */
export const deadlineShift = (first: TimerReading, second: TimerReading): number =>
  Math.min(
    Math.abs(browserDeadline(second) - browserDeadline(first)),
    Math.abs(realDeadline(second) - realDeadline(first)),
  );

const isCounting = ({ remainingMs }: TimerReading) => remainingMs !== null && remainingMs > 0;

/** A new sale may start once the last one is over, unless it starts again with the same time on the clock. */
const isNewSale = (first: TimerReading, second: TimerReading, allowed: number) =>
  browserDeadline(first) < browserTime(second) &&
  realDeadline(first) < realTime(second) &&
  Math.abs(left(first) - left(second)) > allowed;

export type Outcome = 'moved' | 'held' | 'cannot-tell';

/**
 * Compares two readings of one countdown. `held` needs enough time to have passed, by the clock that fits, for
 * a false countdown to have shown itself. Two looks in the same second prove nothing.
 */
export const compareDeadlines = (first: TimerReading, second: TimerReading): Outcome => {
  if (!isCounting(first) || !isCounting(second)) return 'cannot-tell';
  const allowed = tolerance(first, second);
  if (deadlineShift(first, second) > allowed) return isNewSale(first, second, allowed) ? 'cannot-tell' : 'moved';
  const clocks = [
    { moved: browserDeadline(second) - browserDeadline(first), passed: browserTime(second) - browserTime(first) },
    { moved: realDeadline(second) - realDeadline(first), passed: realTime(second) - realTime(first) },
  ];
  const settled = clocks.some(({ moved, passed }) => Math.abs(moved) <= allowed && Math.abs(passed) > allowed);
  return settled ? 'held' : 'cannot-tell';
};

export interface TimerGroup {
  readonly path: string;
  /** The reading every other one is compared with: an ordinary first visit when there is one. */
  readonly first: TimerReading;
  readonly readings: readonly TimerReading[];
}

/** The same words can count down to different things on different pages, so the page is part of the group. */
export const groupTimers = (readings: readonly TimerReading[]): TimerGroup[] =>
  [...Map.groupBy(readings, ({ timer, path }) => JSON.stringify([timer, path])).values()].flatMap((group) => {
    const first =
      group.find(({ condition, remainingMs }) => condition === 'first-visit' && remainingMs !== null) ?? group[0];
    return first ? [{ path: first.path, first, readings: group }] : [];
  });

/**
 * Text that looks like a countdown and never moves is not one, whatever it is. It takes two looks at one open page
 * with time between them: a timer that starts again on every load shows the same digits after every load.
 */
export const isStill = ({ readings }: TimerGroup): boolean => {
  const last = readings.findIndex(({ condition }) => condition === 'past-zero');
  const [before, after] = [readings[last - 1], readings[last]];
  return (
    before !== undefined &&
    after !== undefined &&
    before.visit === after.visit &&
    browserTime(after) - browserTime(before) > tolerance(before, after) &&
    readings.every((reading) => isCounting(reading) && left(reading) === left(after))
  );
};

/**
 * True when the countdown jumped along with the browser's clock, so it is worked out in the page. One that a server
 * sends does not notice, and shows time left after its end by that clock without having started again.
 */
export const followsBrowser = ({ readings }: TimerGroup, { visit }: TimerReading): boolean => {
  const forward = readings.findIndex((reading) => reading.visit === visit && reading.condition === 'clock-forward');
  const [before, after] = [readings[forward - 1], readings[forward]];
  if (!before || !after || before.visit !== visit || !isCounting(before) || !isCounting(after)) return false;
  const allowed = tolerance(before, after);
  return (
    Math.abs(browserDeadline(after) - browserDeadline(before)) <= allowed &&
    Math.abs(realDeadline(after) - realDeadline(before)) > allowed
  );
};

/** A look by a shopper the page has not met, or by the same one coming back. */
export const isFreshVisit = (reading: TimerReading, first: TimerReading) =>
  reading.condition === 'fresh-profile' || (reading.condition === 'first-visit' && reading.visit !== first.visit);

/**
 * True when a second visit settled whether this countdown is fixed. A deadline that moved on another day may be
 * a new sale, so that settles nothing until the sale has ended often enough to say so.
 */
export const wasTested = ({ first, readings, path }: TimerGroup): boolean =>
  isStill({ first, readings, path }) ||
  readings.some((reading) => {
    const outcome = reading === first ? 'cannot-tell' : compareDeadlines(first, reading);
    return outcome === 'held'
      ? reading.condition === 'another-day' || isFreshVisit(reading, first)
      : outcome === 'moved' && isFreshVisit(reading, first);
  });
