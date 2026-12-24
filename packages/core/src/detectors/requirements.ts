// What each detector needs to have been looked at. One of these unmet means a loose end, never Straight.
import {
  type CollectorId,
  type Evidence,
  type Journey,
  LIST_LIMIT,
  OBSERVATION_LIMIT,
  type Observation,
  type RequirementId,
  type Stage,
} from '../contract/index.ts';
import { contrastsOf, pairsIn } from './reading/answers.ts';
import { groupTimers, wasTested } from './reading/deadlines.ts';
import { journeysOf, placesOf } from './reading/places.ts';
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

const withoutNumbers = (text: string) => text.replace(/\p{N}+/gu, '#');

/** Every countdown that was seen, page by page, has readings that settle whether its deadline is fixed. */
const timersSettled = ({ observations, timerReadings }: Journey) => {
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

const TESTS: Readonly<Record<RequirementId, Test>> = {
  'recording-finished': everyJourney(({ finished }) => finished !== null),
  // These two have no line of their own to say what is missing, and every pattern may turn on them.
  'recording-whole': (evidence) => everyJourney(isWhole)(evidence) && collected('items', 'notices')(evidence),
  'product-seen': productSeen,
  'cart-seen': saw('cart'),
  'payment-seen': saw('payment'),
  'totals-read': totalsRead,
  'controls-read': collected('controls'),
  'contrast-measured': contrastMeasured,
  'dialogs-read': collected('dialogs'),
  'fields-read': collected('fields'),
  'timers-read': collected('timers', 'claims'),
  'timer-tried-twice': (evidence) => journeysOf(evidence).every(timersSettled),
  'frames-readable': framesRead,
  'subscribe-recorded': ({ subscribe }) => reached(subscribe, ['subscribe', 'payment', 'done']),
  'cancel-recorded': ({ cancel }) => reached(cancel, ['cancel', 'done']),
  'person-needed': () => false,
};

export const unmet = (requires: readonly RequirementId[], evidence: Evidence): RequirementId[] =>
  requires.filter((requirement) => !TESTS[requirement](evidence));
