// What was worked out. Everything here can be recomputed from the journeys alone.

import { answer, origin, paise, STAGES } from './journey.ts';
import { PATTERNS, VERDICTS } from './patterns.ts';
import {
  bool,
  decimal,
  exactly,
  type Infer,
  integer,
  list,
  nullable,
  object,
  oneOf,
  optional,
  record,
  text,
} from './schema.ts';

export const ROLES = [
  'item',
  'quantity',
  'discount',
  'tax-included',
  'tax-added',
  'delivery',
  'fee',
  'tip',
  'round-off',
  'subtotal',
  'total',
  'list-price',
  'unread',
] as const;
export type Role = (typeof ROLES)[number];

const ref = () => text(60);

const ledgerRow = object({
  row: ref(),
  label: text(200),
  amount: paise(),
  role: oneOf(...ROLES),
  /** 1 adds to the bill, -1 takes away, 0 is shown but not part of the sum. */
  sign: integer<-1 | 0 | 1>('1, 0 or -1'),
});
export type LedgerRow = Infer<typeof ledgerRow>;

/** One way of reading a bill. `sum(sign * amount) + remainder === total`, always. */
const billReading = object({ rows: list(ledgerRow), total: paise(), remainder: paise(), changes: integer() });
export type BillReading = Infer<typeof billReading>;

export const stepLedger = object({
  observation: ref(),
  stage: oneOf(...STAGES),
  state: oneOf('balanced', 'two-readings', 'remainder', 'no-total'),
  /** The first is the one used. A second is present only when both fit equally well. */
  readings: list(billReading, 2),
});
export type StepLedger = Infer<typeof stepLedger>;

/** One thing the shopper pays for, followed across the journey. */
export const component = object({
  key: text(200),
  label: text(200),
  role: oneOf(...ROLES),
  amount: paise(),
  firstRow: ref(),
  firstStep: ref(),
  lastStep: ref(),
  /**
   * What an earlier step had said about it: the amount, that it is there to take or leave and was left, that
   * something would come, or nothing.
   */
  shownBefore: oneOf('amount', 'offer', 'notice', 'no'),
  chosen: bool(),
  /** True when it is the price first shown for the product the shopper picked. */
  advertised: bool(),
  origin,
});
export type Component = Infer<typeof component>;

export const ledger = object({
  steps: list(stepLedger),
  components: list(component),
  /** The price first shown, and the last total seen. Null when never shown. */
  first: nullable(paise()),
  last: nullable(paise()),
});
export type Ledger = Infer<typeof ledger>;

/** How a number was worked out, so the check can do it again from the records alone. */
export const MEASURES = [
  'amount',
  'sum',
  'difference',
  'count',
  'steps',
  'fields',
  'area-ratio',
  'font-ratio',
  'contrast',
  'distance',
  'deadline-shift',
  'remaining',
  'remainder',
] as const;

const measure = object({
  name: text(40),
  unit: oneOf('paise', 'percent', 'ratio', 'count', 'ms', 'px'),
  value: decimal(),
  how: oneOf(...MEASURES),
  /** The records it is worked out from, in the order the method expects. */
  from: list(ref()),
});
export type Measure = Infer<typeof measure>;

export const RECORD_LIMIT = 60;

export const finding = object({
  id: text(60),
  pattern: oneOf(...PATTERNS),
  strength: oneOf('found', 'needs-eyes'),
  /** Keys into the copy deck: the sentence, and how to check it by hand. */
  say: text(80),
  check: text(80),
  /** Words quoted from the page. Always untrusted: render as text. */
  words: record(text(300), 12),
  measures: list(measure, 12),
  records: list(ref(), RECORD_LIMIT),
  /** The observation to show, and the element inside it to draw a line around. */
  at: ref(),
  origin,
});
export type Finding = Infer<typeof finding>;

export const REQUIREMENTS = [
  'recording-finished',
  'recording-whole',
  'product-seen',
  'cart-seen',
  'payment-seen',
  'totals-read',
  'controls-read',
  'contrast-measured',
  'dialogs-read',
  'fields-read',
  'timers-read',
  'timer-tried-twice',
  'frames-readable',
  'subscribe-recorded',
  'subscribe-ended',
  'cancel-recorded',
  'cancel-ended',
  'person-needed',
] as const;
export type RequirementId = (typeof REQUIREMENTS)[number];

const section = object({
  pattern: oneOf(...PATTERNS),
  verdict: oneOf(...VERDICTS),
  findings: list(text(60)),
  /** What was not observed. Never empty for a loose end, always empty for Straight. */
  missing: list(oneOf(...REQUIREMENTS)),
  /** A question only the merchant can answer, as a copy key. */
  question: optional(text(80)),
  answer: optional(answer),
});
export type Section = Infer<typeof section>;

export const assessment = object({
  schema: exactly(1),
  sections: list(section, PATTERNS.length),
  findings: list(finding),
  ledger: nullable(ledger),
});
export type Assessment = Infer<typeof assessment>;
