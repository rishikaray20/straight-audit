import type { Component, Detector, Evidence, Finding } from '../contract/index.ts';

const stageOf = ({ purchase }: Evidence, id: string) =>
  purchase?.observations.find((seen) => seen.id === id)?.stage ?? 'other';

const toFinding = (evidence: Evidence, component: Component, index: number): Finding => ({
  id: `drip-pricing-${index + 1}`,
  pattern: 'drip-pricing',
  strength: 'found',
  say: 'finding.drip.fee',
  check: 'finding.drip.fee.check',
  words: { label: component.label, step: stageOf(evidence, component.firstStep) },
  measures: [{ name: 'amount', unit: 'paise', value: component.amount, how: 'amount', from: [component.firstRow] }],
  records: [component.firstRow],
  at: component.firstStep,
  origin: component.origin,
});

export const dripPricing: Detector = {
  pattern: 'drip-pricing',
  requires: [
    'recording-finished',
    'recording-whole',
    'product-seen',
    'cart-seen',
    'payment-seen',
    'totals-read',
    'frames-readable',
  ],
  run: (evidence) =>
    (evidence.ledger?.components ?? [])
      .filter(({ role, shownBefore, chosen }) => role === 'fee' && shownBefore === 'no' && !chosen)
      .map((component, index) => toFinding(evidence, component, index)),
};
