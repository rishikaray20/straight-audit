// What kind of journey this was, told from the steps it went through. The merchant is not asked.
import type { Journey, Notice, Observation, Stage } from '@straight-audit/core';

type Purpose = Journey['purpose'];

/** What a page that sells a plan has to say, in whatever words it sells it. */
const OF_A_PLAN: readonly Notice['kind'][] = ['trial', 'recurring', 'renewal'];
const speaksOfAPlan = ({ notices }: Observation) => notices.some(({ kind }) => OF_A_PLAN.includes(kind));

export const purposeOf = (observations: readonly Observation[]): Purpose => {
  const stages = observations.map(({ stage }) => stage);
  const has = (...wanted: readonly Stage[]) => wanted.every((stage) => stages.includes(stage));
  // A bag means a purchase, whatever else was offered on the way. So does an address with a payment after it.
  if (has('cart') || has('address', 'payment')) return 'purchase';
  if (has('cancel')) return 'cancel';
  // A plan is left from the account and joined from the page that sells it. Both can show the same words
  // later on, so the first of the two decides.
  const first = stages.find((stage) => stage === 'account' || stage === 'subscribe');
  if (first) return first === 'account' ? 'cancel' : 'subscribe';
  return !has('address') && observations.some(speaksOfAPlan) ? 'subscribe' : 'purchase';
};

/**
 * A purchase has to get from one page to another to show a change in price. Joining or leaving can happen on
 * one page, and every step that is kept already shows something new.
 */
export const isShort = (observations: readonly Observation[]): boolean =>
  (purposeOf(observations) === 'purchase'
    ? new Set(observations.map(({ stage, path }) => `${stage} ${path}`)).size
    : observations.length) < 2;
