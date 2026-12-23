import type { Change, Component, Ledger, Role } from '../contract/index.ts';
import { likeness, phrase } from '../ledger/words.ts';

/** Reductions and rounding follow from other amounts, so a new one is not news on its own. */
const CHARGES: ReadonlySet<Role> = new Set(['fee', 'delivery', 'tax-added', 'tip']);

/** The last amount of each thing, in the order the things first appeared. */
const latest = ({ components }: Ledger): readonly Component[] => [
  ...new Map(components.map((component) => [component.key, component])).values(),
];

/** Exact names are paired before similar ones, so "Kurta" and "Kurta care kit" are not swapped. */
const findSame = (component: Component, others: readonly Component[]): Component | undefined =>
  others.find(({ key }) => key === component.key) ??
  others.find(
    ({ role, label }) =>
      role === 'item' && component.role === 'item' && likeness(phrase(label), phrase(component.label)) > 0,
  );

/** A pack that never read a bill at some stage cannot say what was not on it. */
const hasLooked = (before: Ledger, after: Ledger, component: Component): boolean => {
  const stage = after.steps.find(({ observation }) => observation === component.firstStep)?.stage;
  return before.steps.some((step) => step.stage === stage && step.readings.length > 0);
};

const newThing = ({ role, label, amount, firstRow }: Component): Change[] => {
  if (role !== 'item' && !CHARGES.has(role)) return [];
  const kind = role === 'item' ? 'new-item' : 'new-fee';
  const pattern = role === 'item' ? 'basket-sneaking' : 'drip-pricing';
  return [{ kind, pattern, label, breaks: false, after: amount, unit: 'paise', afterRef: firstRow }];
};

const changedAmount = (before: Component, after: Component): Change[] =>
  before.amount === after.amount || after.role === 'round-off'
    ? []
    : [
        {
          kind: 'amount-changed',
          pattern: 'drip-pricing',
          label: after.label,
          breaks: false,
          before: before.amount,
          after: after.amount,
          unit: 'paise',
          beforeRef: before.firstRow,
          afterRef: after.firstRow,
        },
      ];

/** What the second bill charges for that the first did not, and what costs something else now. */
export const billChanges = (before: Ledger | null, after: Ledger | null): Change[] => {
  if (!before || !after) return [];
  const known = latest(before);
  return latest(after).flatMap((component) => {
    const same = findSame(component, known);
    if (same) return changedAmount(same, component);
    return hasLooked(before, after, component) ? newThing(component) : [];
  });
};
