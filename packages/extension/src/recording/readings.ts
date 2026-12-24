// One look at each countdown for each time its page was loaded. Two looks some time apart show whether the
// deadline is fixed.
import { LIST_LIMIT, type Observation, type TimerReading } from '@straight-audit/core';
import type { Recording } from './state.ts';

const DAY = 24 * 60 * 60 * 1000;
const INDIA = 5.5 * 60 * 60 * 1000;
const shopDay = (time: string) => Math.floor((Date.parse(time) + INDIA) / DAY);

/** The digits change every second, so a countdown is known by the words around them. */
const nameOf = (text: string) => text.replace(/\p{N}+/gu, '#');

/** The first look at each countdown since its page was loaded. */
export const readingsIn = (
  { path, visit, at, timers, offer }: Observation,
  document: string,
  { readings, loads }: Pick<Recording, 'readings' | 'loads'>,
): Pick<Recording, 'readings' | 'loads'> => {
  const known = loads.filter((load) => load.path === path);
  const fresh = timers
    .map((timer) => ({ ...timer, name: nameOf(timer.text) }))
    .filter(({ name }) => !known.some((load) => load.timer === name && load.document === document));
  const found = fresh.map(
    ({ name, text, remainingMs, origin }, index): TimerReading => ({
      id: `t${readings.length + index + 1}`,
      timer: name,
      condition: known.some((load) => load.timer === name) ? 'reload' : 'first-visit',
      ...{ path, visit, seenAt: at, shiftMs: 0, remainingMs, text, origin },
      ...(offer && { price: offer.price }),
    }),
  );
  return {
    readings: [...readings, ...found].slice(0, LIST_LIMIT),
    loads: [...loads, ...fresh.map(({ name }) => ({ timer: name, path, document }))].slice(-LIST_LIMIT),
  };
};

const sameTimer = (left: TimerReading, right: TimerReading) => left.timer === right.timer && left.path === right.path;

/** True when an earlier visit saw one of these countdowns. */
export const areKnown = (earlier: readonly TimerReading[], now: readonly TimerReading[]): boolean =>
  now.some((reading) => earlier.some((before) => sameTimer(before, reading)));

const ofDay = (reading: TimerReading, first: TimerReading | undefined): TimerReading =>
  first && reading.condition === 'first-visit' && shopDay(first.seenAt) !== shopDay(reading.seenAt)
    ? { ...reading, condition: 'another-day' }
    : reading;

/** Puts a new visit after the ones before it. A look on a later day is told apart from one the same day. */
export const addVisit = (earlier: readonly TimerReading[], now: readonly TimerReading[]): TimerReading[] =>
  [
    ...earlier,
    ...now.map((reading) =>
      ofDay(
        reading,
        earlier.find((before) => sameTimer(before, reading)),
      ),
    ),
  ]
    .slice(-LIST_LIMIT)
    .map((reading, index) => ({ ...reading, id: `t${index + 1}` }));
