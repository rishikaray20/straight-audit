import { LIST_LIMIT, type Paise } from '../contract/index.ts';
import type { Bill } from './bill.ts';
import { hasGrown, type Known, listsKnown } from './carry.ts';
import {
  asNote,
  byThePiece,
  discountedAlready,
  isDiscount,
  isGoods,
  isStandIn,
  nameGoods,
  netGoods,
  standFor,
  sumAndAdded,
  sumOf,
} from './goods.ts';
import { keyOf } from './keys.ts';
import { type Entry, toEntry } from './roles.ts';

/** One layout of a bill to start from. A layout the page does not suggest costs one change. */
export interface Plan {
  readonly cost: 0 | 1;
  readonly entries: readonly Entry[];
  /** What the goods were listed at, when a row stands for them here. See `isWithinListed`. */
  readonly listed: readonly number[];
}

const MOST_LAYOUTS = 3;
const MOST_LISTS = 4;

const linesOf = ({ lines }: Bill): readonly (readonly Entry[])[] =>
  lines
    .map((rows) => rows.map(toEntry).filter(isGoods))
    .filter((goods) => goods.length > 0)
    .flatMap((goods) => {
      const pieces = byThePiece(goods);
      return pieces ? [goods, pieces] : [goods];
    });

const keyOfEntry = ({ row, role }: Entry) => keyOf(row.label, role);

/** What an earlier step charged for and this one does not mention. */
const unmentioned = (list: readonly Entry[], entries: readonly Entry[]): readonly Entry[] => {
  const here = new Set(entries.map(keyOfEntry));
  return list.filter((entry) => !here.has(keyOfEntry(entry)));
};

const roundedDown = ({ entries, ...plan }: Plan): Plan | null => {
  const index = entries.findIndex(({ role, row }) => role === 'round-off' && !row.minus);
  const entry = entries[index];
  const down = entry?.alternatives.find(({ sign }) => sign === -1);
  return entry && down ? { ...plan, entries: entries.with(index, { ...entry, ...down, alternatives: [] }) } : null;
};

/**
 * A page that prints no minus does not say which way it rounded, so both ways are tried for free. Rounding
 * is done to reach whole rupees, so the way that leaves whole rupees goes first.
 */
const roundings = (plan: Plan, total: Paise): Plan[] => {
  const down = plan.cost === 0 ? roundedDown(plan) : null;
  if (!down) return [plan];
  const isWhole = ({ entries }: Plan) => (total - sumOf(entries)) % 100 === 0;
  return isWhole(down) && !isWhole(plan) ? [down, plan] : [plan, down];
};

type Entries = readonly Entry[];
const free = (entries: Entries, listed: readonly number[] = []): Plan => ({ cost: 0, entries, listed });
const changed = (entries: Entries, listed: readonly number[] = []): Plan => ({ cost: 1, entries, listed });

/** The bill lists its goods. A subtotal that agrees with them by the piece settles how they are priced. */
const listedPlans = (entries: Entries, stands: Entries, known: Known): Plan[] => {
  const pieces = byThePiece(entries);
  const settled = [entries, ...(pieces ? [pieces] : [])].flatMap((option) => discountedAlready(option, stands));
  const { bag } = known;
  const isNew = unmentioned(entries.filter(isGoods), bag).length > 0;
  const earlier = isNew ? listsKnown(known).map(netGoods) : [];
  const sums = [entries, pieces ?? entries].map((option) => sumOf(option.filter(isGoods)));
  const agrees = (sum: number | undefined) => stands.some(({ amount }) => amount === sum);
  const charges = unmentioned(bag, entries).filter((entry) => entry.role !== 'item' && !isStandIn(entry));
  const others = [
    ...(charges.length > 0 ? [changed([...entries, ...charges])] : []),
    ...stands
      .filter(({ amount }) => !sums.includes(amount))
      .slice(0, MOST_LAYOUTS)
      .map((stand) => changed(standFor(entries, stand), sums)),
    ...stands
      .slice(0, MOST_LAYOUTS)
      .map((stand) => sumAndAdded(entries, stand, earlier))
      .filter((option) => option.length > 0)
      .map((option) => changed(option)),
  ];
  const first = settled.slice(0, 1).map((option) => free(option));
  if (!pieces || agrees(sums[0])) return [...first, free(entries), ...others];
  return agrees(sums[1]) ? [...first, free(pieces), ...others] : [...first, free(entries), changed(pieces), ...others];
};

/** The bill neither lists its goods nor sums them up, so they are taken from the bag's lines or an earlier step. */
const borrowedPlans = (entries: Entries, bill: Bill, known: Known): Plan[] => {
  const lists = [...linesOf(bill), ...listsKnown(known).map((list) => unmentioned(list, entries))].filter(
    (list) => list.length > 0,
  );
  if (lists.length === 0) return [free(entries)];
  return lists.slice(0, MOST_LISTS).map((list) => free([...list, ...entries]));
};

/** Goods that do not agree with the row standing for them. The reading that leaves least over is the fairest one to show. */
const disagreeing = (list: Entries, entries: Entries, total: Paise): Plan[] => {
  const named = entries.filter((entry) => !isStandIn(entry));
  const goods = unmentioned(list, named);
  const left = (option: Entries) => Math.abs(total - sumOf(option));
  const noted = entries.map((entry) => (isDiscount(entry) ? asNote(entry) : entry));
  return [entries, noted]
    .map((option) => [...goods, ...option])
    .sort((one, two) => left(one) - left(two))
    .slice(0, 1)
    .map((option) => free(option));
};

/** The bill only sums its goods up. The bag's lines, or an earlier step, name them when they agree. */
const summedPlans = (entries: Entries, stands: Entries, bill: Bill, known: Known): Plan[] => {
  const [first, ...rest] = stands;
  if (!first) return borrowedPlans(entries, bill, known);
  const lines = linesOf(bill);
  const earlier = listsKnown(known);
  const named = nameGoods(entries, stands, [...lines, ...earlier.map((list) => list.filter(isGoods))]);
  const compared = lines.length > 0 || hasGrown(known) ? lines : earlier;
  const listed = compared.map(netGoods);
  return [
    ...named.slice(0, MOST_LAYOUTS - 1).map((option) => free(option)),
    ...compared.slice(0, 1).flatMap((goods) => disagreeing(goods, entries, bill.total.amount)),
    free(standFor(entries, first), listed),
    ...rest.slice(0, MOST_LAYOUTS).map((stand) => changed(standFor(entries, stand), listed)),
  ];
};

/** The layouts to try, likeliest first. The first one is what the page itself suggests. */
export const plansFor = (bill: Bill, known: Known): readonly Plan[] => {
  const read = bill.rows.map(toEntry);
  const isListed = read.some(isGoods);
  // Beside listed goods, "2 x 1,299" repeats one of them and can never be a line of its own.
  const entries = isListed ? read.map((entry) => (entry.role === 'quantity' ? asNote(entry) : entry)) : read;
  const stands = entries.filter((entry) => isStandIn(entry) && !entry.row.struck && entry.amount > 0);
  const plans = isListed ? listedPlans(entries, stands, known) : summedPlans(entries, stands, bill, known);
  const small = plans.filter((plan) => plan.entries.length < LIST_LIMIT);
  return (small.length > 0 ? small : [free(entries)]).flatMap((plan) => roundings(plan, bill.total.amount));
};
