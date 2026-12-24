// What each detector needs to have been looked at. One of these unmet means a loose end, never Straight.
import {
  type CollectorId,
  type Evidence,
  type Journey,
  journeysOf,
  LIST_LIMIT,
  OBSERVATION_LIMIT,
  type Observation,
  type RequirementId,
  type Stage,
} from '../contract/index.ts';
import { areAnswersClear, contrastsOf, pairsIn } from './reading/answers.ts';
import { contactNotices } from './reading/contact.ts';
import { groupTimers, wasTested } from './reading/deadlines.ts';
import { placesOf } from './reading/places.ts';
import { isEveryTotalFollowed } from './reading/totals.ts';
import { THRESHOLDS } from './thresholds.ts';

type Test = (evidence: Evidence) => boolean;

const everyJourney =
  (test: (journey: Journey) => boolean): Test =>
  (evidence) => {
    const journeys = journeysOf(evidence);
    return journeys.length > 0 && journeys.every((journey) => journey.observations.length > 0 && test(journey));
  };

/** A list as long as the contract allows was probably cut there, so its end was not seen. */
const looked = (collector: CollectorId) => (observation: Observation) =>
  observation.ran.includes(collector) && observation[collector].length < LIST_LIMIT;

const collected = (...collectors: readonly CollectorId[]) =>
  everyJourney(({ observations }) => collectors.every((collector) => observations.every(looked(collector))));

/** Nothing missing at the start, in the middle or at the end, and no room for doubt that it was cut short. */
const isWhole = ({ finished, observations }: Journey) =>
  finished?.observations === observations.length &&
  observations.length < OBSERVATION_LIMIT &&
  observations.every(({ seq }, index) => seq === index) &&
  new Set(observations.map(({ id }) => id)).size === observations.length;

const firstOf = ({ purchase }: Evidence, test: (observation: Observation) => boolean) =>
  purchase?.observations.findIndex(test) ?? -1;

const saw =
  (stage: Stage): Test =>
  (evidence) =>
    firstOf(evidence, (seen) => seen.stage === stage) >= 0;

const isPriced = ({ stage }: Pick<Observation, 'stage'>) => stage === 'cart' || stage === 'payment';

/** The first price only counts as the first when it was seen before the bag. */
const productSeen: Test = (evidence) => {
  const product = firstOf(evidence, ({ offer }) => offer !== undefined);
  const priced = firstOf(evidence, isPriced);
  return product >= 0 && (priced < 0 || product <= priced);
};

const isFollowed = ({ items, rows }: Observation) =>
  items.length <= THRESHOLDS.bagLines &&
  rows.filter(({ region }) => region === 'cart-line').length <= THRESHOLDS.bagLines;

const totalsRead: Test = (evidence) =>
  (evidence.purchase?.observations ?? []).every((seen) => looked('rows')(seen) && isFollowed(seen)) &&
  (evidence.ledger?.steps.every((step) => !isPriced(step) || step.state !== 'no-total') ?? false) &&
  isEveryTotalFollowed(evidence);

/** A request can be closed as often as it was seen. Closed more often, it came back when nobody was looking. */
const everyClosingSeen = everyJourney(({ observations }) =>
  observations.every(({ actions }, index) => {
    const closed = actions.filter(({ did }) => did === 'dismiss').length;
    return closed <= (observations[index - 1]?.dialogs.length ?? 0);
  }),
);

const withoutNumbers = (text: string) => text.replace(/\p{N}+/gu, '#');

/** Drawn twice, one clock shows the same time. Anything further apart is two clocks under one name. */
const SAME_CLOCK_MS = 2000;
const hasTwins = ({ timers }: Observation) =>
  [...Map.groupBy(timers, ({ text }) => withoutNumbers(text)).values()].some((alike) => {
    const left = alike.map(({ remainingMs }) => remainingMs);
    return Math.max(...left) - Math.min(...left) > SAME_CLOCK_MS;
  });

/**
 * Every countdown that was seen, page by page, has readings that settle whether its deadline is fixed. A reading
 * knows its timer by its words, so of two clocks with the same words nobody can say which one it belongs to.
 */
const timersSettled = ({ observations, timerReadings }: Journey) => {
  if (observations.some(hasTwins)) return false;
  const settled = groupTimers(timerReadings).filter(wasTested);
  return [...Map.groupBy(observations, ({ path }) => path)].every(([path, seen]) => {
    const names = new Set(seen.flatMap(({ timers }) => timers.map(({ text }) => withoutNumbers(text))));
    return settled.filter((group) => group.path === path).length >= names.size;
  });
};

const framesRead = everyJourney(({ observations }) =>
  observations.every((observation) => {
    const covered = observation.frames.reduce((sum, { readable, covers }) => sum + (readable ? 0 : covers), 0);
    return looked('frames')(observation) && covered < THRESHOLDS.frameShare;
  }),
);

/** Where a yes and a no were compared, both could be measured. */
const contrastMeasured: Test = (evidence) => {
  const places = placesOf(evidence);
  return places.length > 0 && places.flatMap(pairsIn).every((pair) => contrastsOf(pair) !== null);
};

const reached = (journey: Journey | undefined, stages: readonly Stage[]) =>
  journey?.observations.some(({ stage }) => stages.includes(stage)) ?? false;

/** As far as a recording can go: it asks for money, or it has begun without. Nobody pays to test a page. */
const isJoined = (journey: Journey) =>
  reached(journey, ['payment', 'done']) ||
  journey.observations.some(({ controls }) => controls.some(({ kind }) => kind === 'pay'));

const TESTS: Readonly<Record<RequirementId, Test>> = {
  'recording-finished': everyJourney(({ finished }) => finished !== null),
  // These two have no line of their own to say what is missing, and every pattern may turn on them.
  'recording-whole': (evidence) => everyJourney(isWhole)(evidence) && collected('items', 'notices')(evidence),
  'product-seen': productSeen,
  'cart-seen': saw('cart'),
  'payment-seen': saw('payment'),
  'totals-read': totalsRead,
  'controls-read': (evidence) => collected('controls')(evidence) && placesOf(evidence).every(areAnswersClear),
  'contrast-measured': contrastMeasured,
  'dialogs-read': (evidence) => collected('dialogs')(evidence) && everyClosingSeen(evidence),
  'fields-read': collected('fields'),
  'timers-read': collected('timers', 'claims'),
  'timer-tried-twice': (evidence) => journeysOf(evidence).every(timersSettled),
  'frames-readable': framesRead,
  'subscribe-recorded': ({ subscribe }) => reached(subscribe, ['subscribe', 'payment', 'done']),
  'subscribe-ended': ({ subscribe }) => !subscribe || isJoined(subscribe),
  'cancel-recorded': ({ cancel }) => reached(cancel, ['cancel', 'done']),
  'cancel-ended': (evidence) =>
    !evidence.cancel || reached(evidence.cancel, ['done']) || contactNotices(placesOf(evidence, ['cancel'])).length > 0,
  'person-needed': () => false,
};

export const unmet = (requires: readonly RequirementId[], evidence: Evidence): RequirementId[] =>
  requires.filter((requirement) => !TESTS[requirement](evidence));
