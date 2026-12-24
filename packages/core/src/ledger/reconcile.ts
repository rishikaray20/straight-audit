import type { Paise } from '../contract/index.ts';
import { isGoods, isStandIn, isWithinListed, sumOf } from './goods.ts';
import { keyOf } from './keys.ts';
import type { Plan } from './plans.ts';
import type { Alternative, Entry } from './roles.ts';

/** With more rows than this, only the first are searched. Rows of the summary come before goods. */
export const MOST_CANDIDATES = 14;
/**
 * A reading that needs more changes than this explains nothing: with enough freedom any total can be met by
 * chance, and a charge nobody named would vanish into it.
 */
export const MOST_CHANGES = 3;

export interface Fit {
  readonly entries: readonly Entry[];
  readonly changes: number;
}

export interface Reconciled {
  /** One reading, two that differ, or the starting one when none meets the total. */
  readonly fits: readonly Fit[];
  readonly isMet: boolean;
  /** How many readings were looked at. The bound is on this number, not on time. */
  readonly looks: number;
}

interface Found extends Fit {
  readonly weight: number;
}

type Swap = readonly [entry: Entry, to: Alternative];

const apply = (entries: readonly Entry[], swaps: readonly Swap[]): readonly Entry[] =>
  entries.map((entry) => {
    const to = swaps.find(([changed]) => changed === entry)?.[1];
    return to ? { ...entry, role: to.role, sign: to.sign } : entry;
  });

const candidatesOf = (entries: readonly Entry[]): readonly Entry[] => {
  const open = entries.filter(({ alternatives }) => alternatives.length > 0);
  return [...open.filter((entry) => !isGoods(entry)), ...open.filter(isGoods)].slice(0, MOST_CANDIDATES);
};

/** One look: what a layout says after some swaps, when that meets the total. */
const lookAt = (plan: Plan, swaps: readonly Swap[]): Found[] => {
  const entries = apply(plan.entries, swaps);
  if (!isWithinListed(entries, plan.listed)) return [];
  const weight = swaps.reduce((sum, [, to]) => sum + to.weight, 0);
  return [{ entries, changes: swaps.length + plan.cost, weight }];
};

/** Tries every way to change exactly `changes` rows of one layout. */
const search = (plan: Plan, total: Paise, changes: number): { readonly found: Found[]; readonly looks: number } => {
  const candidates = candidatesOf(plan.entries);
  const found: Found[] = [];
  let looks = 0;
  const walk = (from: number, left: number, sum: number, swaps: readonly Swap[]): void => {
    looks += 1;
    if (left === 0) {
      if (sum === total) found.push(...lookAt(plan, swaps));
      return;
    }
    for (const [index, entry] of candidates.entries()) {
      if (index < from) continue;
      for (const to of entry.alternatives)
        walk(index + 1, left - 1, sum + (to.sign - entry.sign) * entry.amount, [...swaps, [entry, to]]);
    }
  };
  walk(0, changes, sumOf(plan.entries), []);
  return { found, looks };
};

const isPaid = ({ sign, amount }: Entry) => sign !== 0 && amount !== 0;
const isReduction = ({ role }: Entry) => role === 'discount';
const isForGoods = (entry: Entry) => entry.role === 'item' || isStandIn(entry) || isReduction(entry);

const describe = (entries: readonly Entry[]) =>
  entries
    .map(({ row, role, sign, amount }) => `${sign * amount} ${keyOf(row.label, role)}`)
    .sort()
    .join('\n');

/**
 * Readings of one layout share nearly all of their lines, each at the same place. Only the others are worth
 * describing: a long bill can be read in hundreds of ways.
 */
const unshared = (entries: readonly Entry[], other: readonly Entry[]): readonly Entry[] =>
  entries.length === other.length ? entries.filter((entry, index) => entry !== other[index]) : entries;

/**
 * Two readings are the same bill when the shopper pays for the same things. When one of them sums the goods
 * up and the other lists them, the goods are compared by what they cost after reductions.
 */
const isSameBill = (left: Fit, right: Fit): boolean => {
  const isSummedUp = [left, right].some(({ entries }) => entries.some((entry) => isStandIn(entry) && isPaid(entry)));
  const paidFor = ({ entries }: Fit, other: Fit) =>
    describe(unshared(entries, other.entries).filter((one) => isPaid(one) && !(isSummedUp && isForGoods(one))));
  return paidFor(left, right) === paidFor(right, left);
};

/** Of several readings with as few changes, the likelier misreadings come first, then the plan tried first. */
const settle = (found: readonly Found[]): readonly Fit[] => {
  const [first, ...rest] = found.toSorted((left, right) => left.weight - right.weight);
  if (!first) return [];
  const second = rest.find((fit) => !isSameBill(first, fit));
  return [first, ...(second ? [second] : [])].map(({ entries, changes }) => ({ entries, changes }));
};

/**
 * Finds the reading of a bill that meets its total with the fewest changes.
 *
 * Ties are settled in this order: fewest changes, then the lowest sum of weights (see `roles.ts`), then the
 * layout tried first, then the changed row nearest the top. Readings that differ in what is paid for are both
 * returned. A reading with no change at all is what the page says, so it is never put in doubt.
 */
export const reconcile = (plans: readonly Plan[], total: Paise): Reconciled => {
  let looks = 0;
  for (let changes = 0; changes <= MOST_CHANGES; changes += 1) {
    const results = plans.filter(({ cost }) => cost <= changes).map((plan) => search(plan, total, changes - plan.cost));
    looks += results.reduce((sum, result) => sum + result.looks, 0);
    const fits = settle(results.flatMap(({ found }) => found));
    if (fits.length > 0) return { fits: changes === 0 ? fits.slice(0, 1) : fits, isMet: true, looks };
  }
  return { fits: plans.slice(0, 1).map(({ entries }) => ({ entries, changes: 0 })), isMet: false, looks };
};
