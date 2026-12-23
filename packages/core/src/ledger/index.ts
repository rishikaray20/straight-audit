import type { Component, Journey, Ledger, Observation, Paise } from '../contract/index.ts';
import { type Known, learnActions, learnBill, learnOffer, NOTHING_KNOWN } from './carry.ts';
import { linesOfProduct } from './chosen.ts';
import { componentsOf } from './components.ts';
import { type SettledStep, settleStep } from './step.ts';
import { phrase } from './words.ts';

export { readStep } from './step.ts';

const settleAll = (observations: readonly Observation[]): SettledStep[] => {
  const settled: SettledStep[] = [];
  let known: Known = NOTHING_KNOWN;
  for (const observation of observations) {
    const before = learnActions(known, observation);
    const step = settleStep(observation, before);
    settled.push(step);
    known = learnOffer(step.charged.length > 0 ? learnBill(step.charged) : before, observation);
  }
  return settled;
};

/** The price first shown for the product that reached the bag, or else for the first product seen. */
const firstPrice = (observations: readonly Observation[], components: readonly Component[]): Paise | null => {
  const offers = observations.flatMap(({ offer }) => (offer ? [offer] : []));
  const goods = components.filter(({ role }) => role === 'item').map(({ label }) => phrase(label));
  return (offers.find(({ title }) => linesOfProduct(phrase(title), goods).length > 0) ?? offers[0])?.price ?? null;
};

/** Reads every bill of a journey and follows each thing on them. The same journey always gives the same ledger. */
export const readLedger = ({ observations }: Journey): Ledger => {
  const settled = settleAll(observations);
  const components = componentsOf(observations, settled);
  const totals = settled.flatMap(({ step, isBag }) => (isBag ? (step.readings[0]?.total ?? []) : []));
  return {
    steps: settled.map(({ step }) => step),
    components,
    first: firstPrice(observations, components),
    last: totals.at(-1) ?? null,
  };
};
