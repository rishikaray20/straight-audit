// One look at a countdown, written down with the clock it was read under.
import type { Observation, Paise, Timer, TimerReading } from '@straight-audit/core';

type Condition = TimerReading['condition'];

/** "1h 05m" loses its hour in the last hour, so the units go with the numbers. */
const TIME_LEFT =
  /(?:\p{N}+\s*(?:days?|hours?|hrs?|minutes?|mins?|seconds?|secs?|[dhms]|दिन|घंटे|घंटा|मिनट|सेकंड|सेकेंड)?(?!\p{L})[\s:,.]*)+/giu;

/** The same countdown has the same name whatever time it shows. */
export const nameOfTimer = (text: string): string => text.replace(TIME_LEFT, '# ').trim().slice(0, 200);

/** What the shopper would pay at that moment: the price of the product, or the last amount of the bill. */
export const priceIn = ({ offer, rows }: Observation): Paise | undefined =>
  offer?.price ?? rows.findLast(({ region, struck }) => region === 'summary' && !struck)?.amount;

export interface Conditions {
  readonly condition: Condition;
  readonly shiftMs: number;
}

const withPrice = (price: Paise | undefined) => (price === undefined ? {} : { price });

export type Draft = Omit<TimerReading, 'id'>;

export const readTimer = (seen: Observation, timer: Timer, { condition, shiftMs }: Conditions): Draft => ({
  ...{ timer: nameOfTimer(timer.text), path: seen.path, condition, visit: seen.visit, seenAt: seen.at, shiftMs },
  ...{ remainingMs: timer.remainingMs, text: timer.text, origin: timer.origin },
  ...withPrice(priceIn(seen)),
});

/** The page was looked at again and the countdown was not there. */
export const readGone = (seen: Observation, last: Draft, { condition, shiftMs }: Conditions): Draft => {
  const { timer, text, origin } = last;
  return {
    ...{ timer, path: seen.path, condition, visit: seen.visit, seenAt: seen.at, shiftMs },
    ...{ remainingMs: null, text, origin, ...withPrice(priceIn(seen)) },
  };
};
