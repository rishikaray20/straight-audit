// Finds money in a total that no row accounts for. Many payment pages show only the total, so a bill is
// compared with the last one that added up before anything is called unexplained.
import type { BillReading, Evidence, LedgerRow, StepLedger } from '../../contract/index.ts';
import { THRESHOLDS } from '../thresholds.ts';
import { isMultiple, offersOf } from './bag.ts';
import { observationAt } from './places.ts';

export interface Unexplained {
  /** `bill`: the rows on one page do not make its total. `rise`: the total went up from one step to the next. */
  readonly kind: 'bill' | 'rise';
  readonly from: readonly string[];
  /** The row that shows the total, when the page has one. */
  readonly total: string | undefined;
  readonly at: string;
  readonly sure: boolean;
}

/** The last total that later ones are compared with. */
interface Settled {
  readonly amount: number;
  readonly ref: string;
  /** False when nobody could say what that total was made of. A rise from it is real, its reason may be unread. */
  readonly sure: boolean;
}

const PRICED = new Set(['cart', 'payment']);
const matters = (amount: number) => Math.abs(amount) > THRESHOLDS.roundOffPaise;

export const totalRow = ({ rows, total }: BillReading): LedgerRow | undefined =>
  rows.findLast(({ role, amount }) => role === 'total' && amount === total);

const isPart = ({ sign }: LedgerRow) => sign !== 0;

/** The ledger lends a page without a bill the price from the product page. That is a price, not a bill. */
const hasBill = (evidence: Evidence, { rows }: BillReading) =>
  rows.some((row) => isPart(row) && observationAt(evidence, row.row)?.stage !== 'product');

/** A radio or box the shopper picked may carry the amount, as with a cash on delivery fee. */
const wasPicked = (evidence: Evidence, step: StepLedger, amount: number) =>
  observationAt(evidence, step.observation)?.controls.some(
    (control) => control.checked && control.touched && control.amount === amount,
  ) ?? false;

const sinceSettled = (evidence: Evidence, step: StepLedger, now: LedgerRow, settled: Settled): Unexplained | null => {
  const firstRows = new Set(evidence.ledger?.components.map(({ firstRow }) => firstRow));
  const isHere = ({ row }: LedgerRow) => observationAt(evidence, row)?.id === step.observation;
  const fresh = (step.readings[0]?.rows ?? []).filter((row) => isPart(row) && firstRows.has(row.row) && isHere(row));
  const rest = now.amount - settled.amount - fresh.reduce((sum, { sign, amount }) => sum + sign * amount, 0);
  if (rest <= THRESHOLDS.roundOffPaise || wasPicked(evidence, step, rest)) return null;
  const from = [now.row, settled.ref, ...fresh.map(({ row }) => row)];
  return { kind: 'rise', from, total: now.row, at: step.observation, sure: settled.sure };
};

/** With no bill to compare with, only the first price is left, and the number of pieces is not known. */
const sinceOffer = (evidence: Evidence, step: StepLedger, now: LedgerRow): Unexplained | null => {
  const [first] = offersOf(evidence);
  if (!first || !matters(now.amount - first.offer.price) || now.amount < first.offer.price) return null;
  if (isMultiple(first.offer.price, now.amount)) return null;
  return { kind: 'rise', from: [now.row, first.at], total: now.row, at: step.observation, sure: false };
};

const inBill = (step: StepLedger, reading: BillReading): Unexplained => ({
  kind: 'bill',
  from: [step.observation],
  total: totalRow(reading)?.row,
  at: step.observation,
  // A total below its rows is an unnamed reduction, and an unread row may be the answer. A person decides.
  sure: reading.remainder > 0 && !reading.rows.some(({ role }) => role === 'unread'),
});

const explain = (evidence: Evidence, step: StepLedger, settled: Settled | null): Unexplained | null => {
  const [reading] = step.readings;
  if (!reading || step.state !== 'remainder' || !PRICED.has(step.stage) || !matters(reading.remainder)) return null;
  const now = totalRow(reading);
  const isBare = !hasBill(evidence, reading);
  if (now && settled && (settled.sure || isBare)) return sinceSettled(evidence, step, now, settled);
  if (now && isBare) return sinceOffer(evidence, step, now);
  return inBill(step, reading);
};

const isPriceOfGoods = (evidence: Evidence, total: number) => {
  const [first] = offersOf(evidence);
  return first !== undefined && isMultiple(first.offer.price, total);
};

interface Followed {
  readonly found: readonly Unexplained[];
  /** Steps whose total nobody could explain, with nothing to compare it with. Silence there means nothing. */
  readonly lost: readonly string[];
}

const addsUp = ({ state, readings: [reading] }: StepLedger) => state !== 'remainder' && !!reading?.rows.some(isPart);

/** Somebody can say what this total is made of, or at least that it is the price of the goods. */
const isUnderstood = (evidence: Evidence, step: StepLedger, total: LedgerRow) =>
  addsUp(step) || step.readings.some((reading) => hasBill(evidence, reading)) || isPriceOfGoods(evidence, total.amount);

const follow = (evidence: Evidence): Followed => {
  const found: Unexplained[] = [];
  const lost: string[] = [];
  let settled: Settled | null = null;
  for (const step of evidence.ledger?.steps ?? []) {
    const problem = explain(evidence, step, settled);
    if (problem) found.push(problem);
    const now = step.readings[0] && totalRow(step.readings[0]);
    if (!now) continue;
    const sure = isUnderstood(evidence, step, now);
    if (!problem && !sure && !settled?.sure && PRICED.has(step.stage)) lost.push(step.observation);
    // Once told, the same gap is not told again at the next step.
    if (problem || addsUp(step) || (!settled && !sure)) settled = { amount: now.amount, ref: now.row, sure };
  }
  return { found, lost };
};

export const unexplained = (evidence: Evidence): readonly Unexplained[] => follow(evidence).found;
export const isEveryTotalFollowed = (evidence: Evidence): boolean => follow(evidence).lost.length === 0;

export const firstTwoReadings = (evidence: Evidence): StepLedger | undefined =>
  evidence.ledger?.steps.find(({ state, stage }) => state === 'two-readings' && PRICED.has(stage));
