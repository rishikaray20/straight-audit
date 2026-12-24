import { type Evidence, type Journey, journeysOf, refIn, type TimerReading } from '../contract/index.ts';
import type { CopyKey } from '../copy/index.ts';
import { type Draft, defineDetector, firstOfEach, quote, WHOLE_PURCHASE } from './define.ts';
import { measure } from './measures.ts';
import {
  browserDeadline,
  compareDeadlines,
  followsBrowser,
  groupTimers,
  isFreshVisit,
  isStill,
  type TimerGroup,
  tolerance,
} from './reading/deadlines.ts';
import { placesOf, seenIn } from './reading/places.ts';
import { THRESHOLDS } from './thresholds.ts';

interface Told {
  readonly say: CopyKey;
  readonly check: CopyKey;
  readonly strength: Draft['strength'];
  readonly measures: Draft['measures'];
  readonly readings: readonly TimerReading[];
}

/** The step to show is the one where the same page was recorded, best of all with its timer in view. */
const placeOf = ({ purpose, observations }: Journey, { path, id }: TimerReading) => {
  const here = observations.filter((seen) => seen.path === path);
  return refIn(purpose, (here.find(({ timers }) => timers.length > 0) ?? here[0] ?? observations[0])?.id ?? id);
};

const DAY = 24 * 60 * 60 * 1000;
const INDIA = 5.5 * 60 * 60 * 1000;
const shopDay = (time: number) => Math.floor((time + INDIA) / DAY);

/** A cut-off that comes round every day by its nature, such as "order in 2 hours for delivery tomorrow". */
const DAILY_CUT_OFF = /deliver|dispatch|ship|order (?:with)?in|order by|get it (?:by|tomorrow)|डिलीवरी/i;

/** Readings of a sale whose end had already passed on a day of its own by the time it was last seen running. */
const endedOn = ({ readings }: TimerGroup): TimerReading[] => {
  const days = readings.filter(
    ({ condition, remainingMs, text }) =>
      (condition === 'first-visit' || condition === 'another-day') && remainingMs !== null && !DAILY_CUT_OFF.test(text),
  );
  const latest = Math.max(...days.map(({ seenAt }) => Date.parse(seenAt)));
  const over = days.filter((reading) => browserDeadline(reading) <= latest);
  return over.filter(
    (reading, index) =>
      over.findIndex((other) => shopDay(browserDeadline(other)) === shopDay(browserDeadline(reading))) === index,
  );
};

type RefOf = (reading: TimerReading) => string;

/** A reload is compared with the last look in the same visit, so a fresh visit is not mistaken for a reload. */
const beforeReload = ({ first, readings }: TimerGroup, reload: TimerReading): TimerReading =>
  readings
    .slice(0, readings.indexOf(reload))
    .findLast(({ visit, remainingMs }) => visit === reload.visit && remainingMs !== null) ?? first;

const restarts = (evidence: Evidence, group: TimerGroup, refs: RefOf): Told[] => {
  const tell = (from: TimerReading, to: TimerReading, key: 'restarted' | 'reload'): Told[] =>
    compareDeadlines(from, to) !== 'moved'
      ? []
      : [
          {
            say: `finding.urgency.${key}`,
            check: `finding.urgency.${key}.check`,
            strength: 'found',
            measures: [
              measure(evidence, 'shown', 'remaining', [refs(to)]),
              measure(evidence, 'moved', 'deadline-shift', [refs(from), refs(to)]),
            ],
            readings: [from, to],
          },
        ];
  const fresh = group.readings.filter((reading) => isFreshVisit(reading, group.first));
  const again = group.readings.filter(({ condition }) => condition === 'reload');
  return [
    ...fresh.flatMap((reading) => tell(group.first, reading, 'restarted')).slice(0, 1),
    ...again.flatMap((reading) => tell(beforeReload(group, reading), reading, 'reload')).slice(0, 1),
  ];
};

const neverEnds = (evidence: Evidence, group: TimerGroup, refs: RefOf): Told[] => {
  const ended = endedOn(group);
  if (ended.length < THRESHOLDS.endedDays) return [];
  return [
    {
      say: 'finding.urgency.many-days',
      check: 'finding.urgency.many-days.check',
      strength: 'found',
      measures: [measure(evidence, 'days', 'count', ended.map(refs))],
      readings: ended,
    },
  ];
};

/**
 * The end came, the price stayed and the same countdown began again, so it was never the end. A cut-off that comes
 * round every day is left out, and so is a countdown that never followed the clock which was moved.
 */
const beginsAgain = (evidence: Evidence, group: TimerGroup, refs: RefOf): Told[] => {
  const after = group.readings.find(({ condition }) => condition === 'past-zero');
  if (!after?.remainingMs || DAILY_CUT_OFF.test(after.text) || !followsBrowser(group, after)) return [];
  const before = beforeReload(group, after);
  const isOver = Date.parse(after.seenAt) > browserDeadline(before);
  const isLater = browserDeadline(after) - browserDeadline(before) > tolerance(before, after);
  if (!isOver || !isLater || after.price !== group.first.price) return [];
  return [
    {
      say: 'finding.urgency.again',
      check: 'finding.urgency.again.check',
      strength: after.price === undefined ? 'needs-eyes' : 'found',
      measures: [measure(evidence, 'shown', 'remaining', [refs(after)])],
      readings: [before, after],
    },
  ];
};

/** What happened when the browser's clock went past the end. Only ever something to look at. */
const atZero = ({ first, readings }: TimerGroup): Told[] => {
  const after = readings.find(({ condition }) => condition === 'past-zero');
  if (!after) return [];
  const gone = after.remainingMs === null;
  // "For dispatch today, order in 3:12:00" never promised another price. Once the van has left it goes away.
  if (gone && DAILY_CUT_OFF.test(first.text)) return [];
  const samePrice = after.price !== undefined && after.price === first.price;
  const priceMoved = after.price !== undefined && first.price !== undefined && !samePrice;
  if (priceMoved || !(gone || samePrice)) return [];
  return [
    {
      say: gone ? 'finding.urgency.gone' : 'finding.urgency.zero',
      check: 'finding.urgency.zero.check',
      strength: 'needs-eyes',
      measures: [],
      readings: [first, after],
    },
  ];
};

/** It says that time is running out and shows time that does not run. That is a claim like any other. */
const standsStill = (journey: Journey, { first, readings }: TimerGroup, refs: RefOf): Draft => ({
  strength: 'needs-eyes',
  say: 'finding.urgency.claim',
  check: 'finding.urgency.claim.check',
  words: { claim: quote(first.text) },
  measures: [],
  records: readings.map(refs),
  at: placeOf(journey, first),
  origin: first.origin,
});

const fromTimers = (evidence: Evidence, journey: Journey): Draft[] => {
  const refs = ({ id }: TimerReading) => refIn(journey.purpose, id);
  return groupTimers(journey.timerReadings).flatMap((group) => {
    if (isStill(group)) return [standsStill(journey, group, refs)];
    const moved = [...restarts(evidence, group, refs), ...neverEnds(evidence, group, refs)];
    const found = moved.length > 0 ? moved : beginsAgain(evidence, group, refs);
    return (found.length > 0 ? found : atZero(group)).map(
      ({ readings, ...told }): Draft => ({
        ...told,
        words: { timer: quote(group.first.text) },
        records: readings.map(refs),
        at: placeOf(journey, group.first),
        origin: group.first.origin,
      }),
    );
  });
};

/** "12 people are looking" and "14 people are looking" are one claim. */
const withoutNumbers = (text: string) => text.replace(/\p{N}+/gu, '#');

const fromClaims = (evidence: Evidence): Draft[] =>
  firstOfEach(seenIn(placesOf(evidence), 'claims'), ({ part }) => `${part.kind} ${withoutNumbers(part.text)}`).map(
    ({ part, ref, at }) => ({
      strength: 'needs-eyes',
      say: 'finding.urgency.claim',
      check: 'finding.urgency.claim.check',
      words: { claim: quote(part.text) },
      measures: [],
      records: [ref],
      at,
      origin: part.origin,
    }),
  );

export const falseUrgency = defineDetector({
  pattern: 'false-urgency',
  requires: [...WHOLE_PURCHASE, 'timers-read', 'timer-tried-twice'],
  question: 'question.false-urgency',
  look: (evidence) => [
    ...journeysOf(evidence).flatMap((journey) => fromTimers(evidence, journey)),
    ...fromClaims(evidence),
  ],
});
