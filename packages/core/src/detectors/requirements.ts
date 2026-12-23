import type { CollectorId, Evidence, Journey, RequirementId } from '../contract/index.ts';

type Test = (evidence: Evidence) => boolean;

/** A frame this large, unread, could hide a whole checkout step. */
const FRAME_SHARE = 10;

const journeysOf = ({ purchase, subscribe, cancel }: Evidence) =>
  [purchase, subscribe, cancel].filter((journey) => journey !== undefined);

const everyJourney =
  (test: (journey: Journey) => boolean): Test =>
  (evidence) => {
    const journeys = journeysOf(evidence);
    return journeys.length > 0 && journeys.every(test);
  };

const isWhole = ({ finished, observations }: Journey) =>
  finished?.observations === observations.length &&
  observations.every((observation, index) => observation.seq === index);

const collected = (collector: CollectorId) =>
  everyJourney(
    ({ observations }) => observations.length > 0 && observations.every(({ ran }) => ran.includes(collector)),
  );

const saw =
  (stage: string): Test =>
  ({ purchase }) =>
    purchase?.observations.some((seen) => seen.stage === stage) ?? false;

const PRICED = ['cart', 'payment'];
const totalsRead: Test = ({ ledger }) =>
  ledger?.steps.every(({ stage, state }) => !PRICED.includes(stage) || state !== 'no-total') ?? false;

const triedTwice: Test = ({ purchase }) => {
  const readings = purchase?.timerReadings ?? [];
  const timers = purchase?.observations.flatMap((observation) => observation.timers) ?? [];
  return timers.length === 0 || new Set(readings.map(({ visit }) => visit)).size > 1;
};

const TESTS: Readonly<Record<RequirementId, Test>> = {
  'recording-finished': everyJourney(({ finished }) => finished !== null),
  'recording-whole': everyJourney(isWhole),
  'product-seen': ({ purchase }) => purchase?.observations.some(({ offer }) => offer !== undefined) ?? false,
  'cart-seen': saw('cart'),
  'payment-seen': saw('payment'),
  'totals-read': totalsRead,
  'controls-read': collected('controls'),
  'dialogs-read': collected('dialogs'),
  'fields-read': collected('fields'),
  'timers-read': collected('timers'),
  'timer-tried-twice': triedTwice,
  'frames-readable': everyJourney(({ observations }) =>
    observations.every(({ frames }) => frames.every(({ readable, covers }) => readable || covers < FRAME_SHARE)),
  ),
  'subscribe-recorded': ({ subscribe }) => subscribe !== undefined,
  'cancel-recorded': ({ cancel }) => cancel !== undefined,
  'person-needed': () => false,
};

export const unmet = (requires: readonly RequirementId[], evidence: Evidence): RequirementId[] =>
  requires.filter((requirement) => !TESTS[requirement](evidence));
