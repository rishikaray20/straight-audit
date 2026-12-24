// The goods of a bill: listed line by line, or summed up by one row that stands for them.
import type { Paise } from '../contract/index.ts';
import { AMOUNT_LIMIT } from '../money/price.ts';
import type { Entry } from './roles.ts';

const MOST_DISCOUNTS = 5;
/** More of one thing than this is not a shopper's bag. */
export const MOST_PIECES = 20;

export const isGoods = ({ role, sign }: Pick<Entry, 'role' | 'sign'>) => role === 'item' && sign === 1;
/** A subtotal or an unstruck list price can stand for the goods when the goods are not listed. */
export const isStandIn = ({ role }: Pick<Entry, 'role'>) => role === 'subtotal' || role === 'list-price';

export const sumOf = (entries: readonly Entry[]) => entries.reduce((sum, { sign, amount }) => sum + sign * amount, 0);

/** What the goods cost after reductions, however they are written down. */
export const netGoods = (entries: readonly Entry[]): number =>
  sumOf(entries.filter((entry) => entry.role === 'item' || entry.role === 'discount' || isStandIn(entry)));

const extend = (entry: Entry): Entry => {
  const pieces = entry.row.quantity ?? 1;
  const isReadable = pieces > 1 && pieces <= AMOUNT_LIMIT && entry.amount * pieces <= AMOUNT_LIMIT;
  return isGoods(entry) && isReadable ? { ...entry, amount: (entry.amount * pieces) as Paise } : entry;
};

/** The same goods with each amount read as the price of one piece, or null when no line has more than one. */
export const byThePiece = (entries: readonly Entry[]): readonly Entry[] | null => {
  const extended = entries.map(extend);
  return extended.some((entry, index) => entry !== entries[index]) ? extended : null;
};

/** Keeps a row on the bill as something the page says, outside the sum for good. */
export const asNote = (entry: Entry): Entry => ({ ...entry, sign: 0, alternatives: [] });

export const standFor = (entries: readonly Entry[], chosen: Entry): readonly Entry[] =>
  entries.map((entry) => {
    if (entry === chosen) return { ...entry, sign: 1 as const };
    return isGoods(entry) ? asNote(entry) : entry;
  });

export const isDiscount = ({ role, sign }: Entry) => role === 'discount' && sign === -1;

/** Every way to pick some of a few entries, the smallest picks first. */
const picksOf = (entries: readonly Entry[]): readonly (readonly Entry[])[] => {
  const picks: Entry[][] = [[]];
  for (const entry of entries.slice(0, MOST_DISCOUNTS)) for (const pick of [...picks]) picks.push([...pick, entry]);
  return picks.sort((left, right) => left.length - right.length);
};

/**
 * Puts the bag's own lines in place of the row that stands for them, when they add up to it. A shop may
 * list goods at the price after a discount and the summary before it. Then that discount is a note.
 */
export const nameGoods = (
  entries: readonly Entry[],
  stands: readonly Entry[],
  lists: readonly (readonly Entry[])[],
): readonly (readonly Entry[])[] =>
  picksOf(entries.filter(isDiscount)).flatMap((pick) =>
    stands.flatMap(({ amount }) =>
      lists
        .filter((goods) => sumOf(goods) === amount + sumOf(pick))
        .map((goods) => [...goods, ...entries.map((entry) => (pick.includes(entry) ? asNote(entry) : entry))]),
    ),
  );

/**
 * The bill lists its goods at the price after a discount, and also shows the sum before it: "Kurta 899, Total MRP
 * 1,199, Discount 300". When the lines agree with what is left, that discount is already in them and is a note.
 */
export const discountedAlready = (
  entries: readonly Entry[],
  stands: readonly Entry[],
): readonly (readonly Entry[])[] => {
  const goods = sumOf(entries.filter(isGoods));
  return picksOf(entries.filter(isDiscount))
    .filter((pick) => pick.length > 0 && stands.some(({ amount }) => amount + sumOf(pick) === goods))
    .map((pick) => entries.map((entry) => (pick.includes(entry) ? asNote(entry) : entry)));
};

/**
 * A row that stands for the goods may be less than they were listed at, or a whole number of them when a page
 * does not say how many there are. If it is anything more, money was added to it that no row names.
 */
export const isWithinListed = (entries: readonly Entry[], listed: readonly number[]): boolean =>
  isWithin(netGoods(entries), listed);

const isWithin = (net: number, listed: readonly number[]): boolean =>
  listed.length === 0 || listed.some((sum) => net <= sum || (sum > 0 && net % sum === 0 && net / sum <= MOST_PIECES));

/**
 * One row sums up the goods the bag already had, and what was added since has a row of its own: "Total MRP 1,199,
 * Discount 300, Gift box 80". The sum has to be one that the earlier goods allow.
 */
export const sumAndAdded = (entries: readonly Entry[], stand: Entry, earlier: readonly number[]): readonly Entry[] => {
  const net = stand.amount + sumOf(entries.filter(isDiscount));
  return earlier.length > 0 && isWithin(net, earlier)
    ? entries.map((entry) => (entry === stand ? { ...entry, sign: 1 as const } : entry))
    : [];
};
