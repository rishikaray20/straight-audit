// Finds things in the evidence by where they were seen, and by the reference a finding gives.
import {
  type Evidence,
  type Journey,
  type Observation,
  PURPOSES,
  refIn,
  type StepLedger,
  type TimerReading,
} from '../../contract/index.ts';

type Purpose = Journey['purpose'];

export interface Place {
  readonly purpose: Purpose;
  readonly observation: Observation;
  /** The observation's reference, with its journey's name when that is not the purchase. */
  readonly at: string;
}

const LISTS = {
  r: 'rows',
  c: 'controls',
  t: 'timers',
  m: 'claims',
  d: 'dialogs',
  i: 'items',
  f: 'fields',
  n: 'notices',
} as const;
type ListName = (typeof LISTS)[keyof typeof LISTS];
type Part<K extends ListName> = Observation[K][number];

export interface Seen<T> extends Place {
  readonly part: T;
  readonly ref: string;
}

export const journeysOf = ({ purchase, subscribe, cancel }: Evidence): Journey[] =>
  [purchase, subscribe, cancel].filter((journey) => journey !== undefined);

export const placesOf = (evidence: Evidence, purposes: readonly Purpose[] = PURPOSES): Place[] =>
  purposes.flatMap((purpose) =>
    (evidence[purpose]?.observations ?? []).map((observation) => ({
      purpose,
      observation,
      at: refIn(purpose, observation.id),
    })),
  );

const partsOf = <K extends ListName>(observation: Observation, list: K) => observation[list] as readonly Part<K>[];

export const seenIn = <K extends ListName>(places: readonly Place[], list: K): Seen<Part<K>>[] =>
  places.flatMap((place) =>
    partsOf(place.observation, list).map((part) => ({ ...place, part, ref: refIn(place.purpose, part.id) })),
  );

const REFERENCE = /^(?:(subscribe|cancel):)?(?:(t\d+)|(o\d+)(?:\.[a-z]\d+)?)$/;

const parseRef = (ref: string) => {
  const [, prefix, reading, observation] = REFERENCE.exec(ref) ?? [];
  const purpose = (prefix ?? 'purchase') as Purpose;
  return { purpose, reading, observation, inner: ref.slice(prefix ? prefix.length + 1 : 0) };
};

export const observationAt = (evidence: Evidence, ref: string): Observation | undefined => {
  const { purpose, observation } = parseRef(ref);
  return evidence[purpose]?.observations.find(({ id }) => id === observation);
};

export const partAt = <K extends ListName>(evidence: Evidence, list: K, ref: string): Part<K> | undefined => {
  const found = observationAt(evidence, ref);
  const { inner } = parseRef(ref);
  return found && partsOf(found, list).find(({ id }) => id === inner);
};

export const readingAt = (evidence: Evidence, ref: string): TimerReading | undefined => {
  const { purpose, reading } = parseRef(ref);
  return evidence[purpose]?.timerReadings.find(({ id }) => id === reading);
};

/** The list a reference points into, or null when it names a whole observation or a timer reading. */
export const listOf = (ref: string): ListName | null => {
  const letter = /\.([a-z])\d+$/.exec(ref)?.[1] ?? '';
  return Object.hasOwn(LISTS, letter) ? LISTS[letter as keyof typeof LISTS] : null;
};

export const stepAt = ({ ledger }: Evidence, observation: string): StepLedger | undefined =>
  ledger?.steps.find((step) => step.observation === observation);

/** The way the bill was read when a row counted for or against the shopper. */
export const signAt = (evidence: Evidence, ref: string): -1 | 0 | 1 | undefined =>
  stepAt(evidence, ref.split('.')[0] ?? '')?.readings[0]?.rows.find(({ row }) => row === ref)?.sign;

/**
 * True when nothing before this step is missing: the product page was seen, every observation up to here is
 * present, and each had its prices read. Only then can a finding say that something was not shown earlier.
 */
export const allReadBefore = ({ purchase }: Evidence, observation: string): boolean => {
  const observations = purchase?.observations ?? [];
  const index = observations.findIndex(({ id }) => id === observation);
  const before = observations.slice(0, index);
  return (
    before.some(({ stage, offer }) => offer !== undefined || stage === 'product') &&
    observations.slice(0, index + 1).every(({ seq, ran }, position) => seq === position && ran.includes('rows'))
  );
};
