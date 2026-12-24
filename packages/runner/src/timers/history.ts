// Readings the merchant's own earlier runs made of the same countdowns. Each was a first visit on its day.
import type { Journey, TimerReading } from '@straight-audit/core';
import type { Draft } from './reading.ts';

type Known = Pick<Draft, 'timer' | 'path'>;
const nameOf = ({ timer, path }: Known) => JSON.stringify([timer, path]);

/** Enough for a check every day for a month. */
const MOST = 30;

export interface Earlier {
  readonly site: string;
  readonly purpose: Journey['purpose'];
  /** The countdowns seen today. Others have nothing to be compared with. */
  readonly today: readonly Known[];
}

export const earlierReadings = (packs: readonly (readonly Journey[])[], { site, purpose, today }: Earlier): Draft[] => {
  const wanted = new Set(today.map(nameOf));
  return packs
    .flatMap((journeys, index) =>
      journeys
        .filter((journey) => journey.site === site && journey.purpose === purpose)
        .flatMap(({ timerReadings }) => timerReadings)
        .filter((reading) => reading.condition === 'first-visit' && wanted.has(nameOf(reading)))
        .map(
          ({ id: _, ...reading }): Draft => ({ ...reading, condition: 'another-day', visit: `earlier-${index + 1}` }),
        ),
    )
    .toSorted((left, right) => left.seenAt.localeCompare(right.seenAt))
    .slice(-MOST);
};

export const numbered = (drafts: readonly Draft[]): TimerReading[] =>
  drafts.map((draft, index) => ({ id: `t${index + 1}`, ...draft }));
