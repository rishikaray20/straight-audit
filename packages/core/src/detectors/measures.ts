// Every number in a sentence comes from here, and `remeasure` works it out from the records alone. Detectors
// build their measures with the same function, so a finding cannot state a number that a check would not get.
//
// What `from` holds, by method:
//   amount, contrast, remaining   the one record that shows it
//   sum                           every amount to add
//   difference                    the larger amount, then everything to take away from it
//   count                         one record for each thing counted
//   steps, fields                 every observation of one journey, in order
//   area-ratio, font-ratio        the smaller control, then the one it is compared with
//   distance                      two controls
//   deadline-shift                two readings of one timer, the first one first
//   remainder                     the observation whose bill does not add up
import type { Control, Evidence, Measure } from '../contract/index.ts';
import { unitPrice } from './reading/bag.ts';
import { deadlineShift } from './reading/deadlines.ts';
import { listOf, observationAt, partAt, readingAt, signAt, stepAt } from './reading/places.ts';
import { countRequired, countScreens } from './reading/screens.ts';

type Method = Measure['how'];
type Work = (evidence: Evidence, from: readonly string[]) => number | undefined;

/** The one place where a number is rounded. Adding zero turns -0 into 0, which JSON could not tell apart. */
const wholePercent = (share: number) => Math.round(share * 100) + 0;
const twoDecimals = (value: number) => Math.round(value * 100) / 100 + 0;

type AmountReader = (evidence: Evidence, ref: string) => number | undefined;
const AMOUNTS: Readonly<Record<string, AmountReader>> = {
  rows: (evidence, ref) => partAt(evidence, 'rows', ref)?.amount,
  controls: (evidence, ref) => partAt(evidence, 'controls', ref)?.amount,
  notices: (evidence, ref) => partAt(evidence, 'notices', ref)?.amount,
  items: (evidence, ref) => {
    const item = partAt(evidence, 'items', ref);
    return item && unitPrice(item);
  },
};

export const amountAt: AmountReader = (evidence, ref) => {
  const list = listOf(ref);
  return list ? AMOUNTS[list]?.(evidence, ref) : observationAt(evidence, ref)?.offer?.price;
};

const signedAmount: AmountReader = (evidence, ref) => {
  const amount = amountAt(evidence, ref);
  return amount !== undefined && signAt(evidence, ref) === -1 ? -amount : amount;
};

const total = (evidence: Evidence, refs: readonly string[]) =>
  refs.reduce((sum, ref) => sum + (signedAmount(evidence, ref) ?? Number.NaN), 0);

const observations = (evidence: Evidence, refs: readonly string[]) =>
  refs.map((ref) => observationAt(evidence, ref)).filter((seen) => seen !== undefined);

/** Reads two controls. An unknown reference gives no number, which never equals a stated one. */
const pair =
  (compare: (one: Control, other: Control) => number): Work =>
  (evidence, [one = '', other = '']) => {
    const [first, second] = [partAt(evidence, 'controls', one), partAt(evidence, 'controls', other)];
    return first && second && compare(first, second);
  };

const area = ({ rect }: Control) => rect.w * rect.h;
const centre = ({ rect }: Control) => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });

const apart = (one: Control, other: Control) => {
  const [from, to] = [centre(one), centre(other)];
  // Math.hypot may differ in the last digit between engines. A square root may not.
  return Math.round(Math.sqrt((from.x - to.x) ** 2 + (from.y - to.y) ** 2));
};

const METHODS: Readonly<Record<Method, { readonly unit: Measure['unit']; readonly work: Work }>> = {
  amount: { unit: 'paise', work: (evidence, [ref = '']) => amountAt(evidence, ref) },
  sum: { unit: 'paise', work: total },
  difference: {
    unit: 'paise',
    work: (evidence, [first = '', ...rest]) => (amountAt(evidence, first) ?? Number.NaN) - total(evidence, rest),
  },
  count: { unit: 'count', work: (_evidence, from) => new Set(from).size },
  steps: { unit: 'count', work: (evidence, from) => countScreens(observations(evidence, from)) },
  fields: { unit: 'count', work: (evidence, from) => countRequired(observations(evidence, from)) },
  'area-ratio': { unit: 'percent', work: pair((one, other) => wholePercent(1 - area(one) / area(other))) },
  'font-ratio': { unit: 'percent', work: pair((one, other) => wholePercent(1 - one.fontPx / other.fontPx)) },
  contrast: {
    unit: 'ratio',
    work: (evidence, [ref = '']) => {
      const seen = partAt(evidence, 'controls', ref)?.contrast;
      return typeof seen === 'number' ? twoDecimals(seen) : undefined;
    },
  },
  distance: { unit: 'px', work: pair(apart) },
  'deadline-shift': {
    unit: 'ms',
    work: (evidence, [one = '', other = '']) => {
      const [first, second] = [readingAt(evidence, one), readingAt(evidence, other)];
      return first && second && deadlineShift(first, second);
    },
  },
  remaining: { unit: 'ms', work: (evidence, [ref = '']) => readingAt(evidence, ref)?.remainingMs ?? undefined },
  remainder: { unit: 'paise', work: (evidence, [ref = '']) => stepAt(evidence, ref)?.readings[0]?.remainder },
};

/** Works a measure out again. Not a number when a record it names is missing, so it can never match. */
export const remeasure = ({ how, from }: Pick<Measure, 'how' | 'from'>, evidence: Evidence): number =>
  METHODS[how].work(evidence, from) ?? Number.NaN;

export const measure = (evidence: Evidence, name: string, how: Method, from: readonly string[]): Measure => ({
  name,
  unit: METHODS[how].unit,
  value: remeasure({ how, from: [...from] }, evidence),
  how,
  from: [...from],
});
