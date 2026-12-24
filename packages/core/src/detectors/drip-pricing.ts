import type { Component, Evidence, Origin, Role, Stage } from '../contract/index.ts';
import { type CopyKey, isCopyKey, say } from '../copy/index.ts';
import { type Draft, defineDetector, quote, WHOLE_PURCHASE } from './define.ts';
import { measure } from './measures.ts';
import { extrasOf, isPayable } from './reading/add-ons.ts';
import { allReadBefore, observationAt, partAt } from './reading/places.ts';
import { feeRises, itemRises, type Rise } from './reading/price-rises.ts';
import { firstTwoReadings, totalRow, type Unexplained, unexplained } from './reading/totals.ts';
import { THRESHOLDS } from './thresholds.ts';

const LATE: ReadonlySet<Role> = new Set(['fee', 'delivery', 'tax-added', 'round-off']);

const nameOfStep = (stage: Stage): string => {
  const key = `stage.the.${stage}`;
  if (stage === 'payment') return say('stage.last');
  return say(isCopyKey(key) ? key : 'stage.the.other');
};

const isLate = (evidence: Evidence, component: Component) =>
  LATE.has(component.role) &&
  component.shownBefore !== 'amount' &&
  !component.chosen &&
  isPayable(evidence, component) &&
  observationAt(evidence, component.firstStep)?.stage !== 'product' &&
  !(component.role === 'round-off' && component.amount <= THRESHOLDS.roundOffPaise);

/** A line that has to be counted for the bill to add up, though its name does not say that it is a charge. */
const isUnnamed = (evidence: Evidence, component: Component) =>
  component.role === 'unread' &&
  component.shownBefore !== 'amount' &&
  !component.chosen &&
  isPayable(evidence, component) &&
  observationAt(evidence, component.firstStep)?.stage !== 'product';

const fromUnnamed = (evidence: Evidence, { firstRow, firstStep, origin }: Component): Draft => ({
  strength: 'needs-eyes',
  say: 'finding.drip.unnamed',
  check: 'finding.drip.unnamed.check',
  words: { step: nameOfStep(observationAt(evidence, firstStep)?.stage ?? 'other') },
  measures: [measure(evidence, 'amount', 'amount', [firstRow])],
  records: [firstRow],
  at: firstStep,
  origin,
});

const fromFee = (evidence: Evidence, component: Component): Draft => {
  const { label, firstRow, firstStep, origin, shownBefore } = component;
  const said = shownBefore === 'notice';
  const stage = observationAt(evidence, firstStep)?.stage ?? 'other';
  return {
    strength: !said && allReadBefore(evidence, firstStep) ? 'found' : 'needs-eyes',
    say: said ? 'finding.drip.notice' : 'finding.drip.fee',
    check: said ? 'finding.drip.notice.check' : 'finding.drip.fee.check',
    words: { label: quote(label), step: nameOfStep(stage) },
    measures: [measure(evidence, 'amount', 'amount', [firstRow])],
    records: [firstRow],
    at: firstStep,
    origin,
  };
};

const fromRise = (evidence: Evidence, rise: Rise, sentence: CopyKey, check: CopyKey): Draft => ({
  strength: rise.doubt ? 'needs-eyes' : 'found',
  say: sentence,
  check: rise.doubt === 'marketplace' ? 'question.drip-pricing' : check,
  words: { label: quote(rise.label) },
  measures: [
    measure(evidence, 'before', 'amount', [rise.before]),
    measure(evidence, 'after', 'amount', [rise.after]),
    measure(evidence, 'rise', 'difference', [rise.after, rise.before]),
  ],
  records: [rise.after, rise.before],
  at: rise.at,
  origin: rise.origin,
});

const originOf = (evidence: Evidence, row = ''): Origin =>
  partAt(evidence, 'rows', row)?.origin ?? { from: 'unknown', why: 'no-stack' };

const fromTotal = (evidence: Evidence, { kind, from, total, at, sure }: Unexplained): Draft => ({
  strength: sure ? 'found' : 'needs-eyes',
  say: kind === 'rise' ? 'finding.drip.total' : 'finding.drip.remainder',
  check: kind === 'rise' ? 'finding.drip.total.check' : 'finding.drip.remainder.check',
  words: {},
  measures: [measure(evidence, 'remainder', kind === 'rise' ? 'difference' : 'remainder', from)],
  records: [...new Set([total ?? at, ...from])],
  at,
  origin: originOf(evidence, total),
});

const twoReadings = (evidence: Evidence): Draft[] => {
  const step = firstTwoReadings(evidence);
  const [reading] = step?.readings ?? [];
  if (!step || !reading) return [];
  const total = totalRow(reading)?.row;
  return [
    {
      strength: 'needs-eyes',
      say: 'finding.drip.two-readings',
      check: 'finding.drip.two-readings.check',
      words: {},
      measures: [],
      records: [total ?? step.observation],
      at: step.observation,
      origin: originOf(evidence, total),
    },
  ];
};

export const dripPricing = defineDetector({
  pattern: 'drip-pricing',
  requires: [...WHOLE_PURCHASE, 'totals-read'],
  look: (evidence) => {
    const { keys } = extrasOf(evidence);
    const components = (evidence.ledger?.components ?? []).filter(({ key }) => !keys.has(key));
    return [
      ...components.filter((one) => isLate(evidence, one)).map((one) => fromFee(evidence, one)),
      ...components.filter((one) => isUnnamed(evidence, one)).map((one) => fromUnnamed(evidence, one)),
      ...itemRises(evidence).map((rise) => fromRise(evidence, rise, 'finding.drip.price', 'finding.drip.price.check')),
      ...feeRises(evidence).map((rise) =>
        fromRise(evidence, rise, 'finding.drip.fee-rise', 'finding.drip.fee-rise.check'),
      ),
      ...unexplained(evidence).map((gap) => fromTotal(evidence, gap)),
      ...twoReadings(evidence),
    ];
  },
});
