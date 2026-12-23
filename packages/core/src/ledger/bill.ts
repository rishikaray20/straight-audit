import type { Control, Observation, PriceRow, Rect } from '../contract/index.ts';
import { AMOUNT_LIMIT } from '../money/price.ts';
import { roleOf } from './roles.ts';
import { plain, WORDS } from './words.ts';

export interface Bill {
  readonly total: PriceRow;
  /** The other rows of the same group, in reading order. */
  readonly rows: readonly PriceRow[];
  /** Lines of the bag that sit in groups with no total of their own, one list for each group. */
  readonly lines: readonly (readonly PriceRow[])[];
}

const numberOf = (id: string) => Number(id.slice(id.lastIndexOf('.') + 2));

/** Top to bottom, then left to right. Page order settles the rest, so the order of the list never matters. */
const inReadingOrder = (left: PriceRow, right: PriceRow) =>
  left.rect.y - right.rect.y || left.rect.x - right.rect.x || numberOf(left.id) - numberOf(right.id);

const groupsOf = (rows: readonly PriceRow[]): PriceRow[][] =>
  Object.values(Object.groupBy(rows.toSorted(inReadingOrder), ({ group }) => group)).filter(
    (rows) => rows !== undefined,
  );

const canBeTotal = ({ struck, minus, free, amount, region }: PriceRow) =>
  !struck && !minus && !free && region !== 'option' && Math.abs(amount) <= AMOUNT_LIMIT;

/** "Amount payable" beats "Total", which beats "Bag total". */
const rankOf = ({ label }: PriceRow): number => {
  const words = plain(label);
  if (WORDS.bagTotal.test(words)) return 1;
  return WORDS.payable.test(words) ? 3 : 2;
};

/** A larger tuple wins. The first place where two differ decides. */
const compare = (left: readonly number[], right: readonly number[]): number => {
  for (const [index, value] of left.entries()) {
    const other = right[index] ?? 0;
    if (value !== other) return value - other;
  }
  return 0;
};

/** The last of the largest, so on a tie the row further down wins. */
const best = <T>(items: readonly T[], rank: (item: T) => readonly number[]): T | null =>
  items.reduce<T | null>((kept, item) => (kept === null || compare(rank(item), rank(kept)) >= 0 ? item : kept), null);

/**
 * With no word for a total, a last row that stands out can only be one, unless it is less than the dearest
 * row could cost after every discount on the page.
 */
const unnamedTotal = (rows: readonly PriceRow[]): PriceRow | null => {
  const last = rows.at(-1);
  if (!last || !canBeTotal(last) || last.region === 'cart-line' || last.region === 'product') return null;
  const others = rows.slice(0, -1).filter(({ struck }) => !struck);
  const isUnknown = ['item', 'unread'].includes(roleOf(last));
  const isLoudest = others.length > 0 && others.every(({ emphasis }) => emphasis < last.emphasis);
  const reduced = others.reduce((sum, row) => (roleOf(row) === 'discount' ? sum + row.amount : sum), 0);
  return isUnknown && isLoudest && others.every(({ amount }) => amount <= last.amount + reduced) ? last : null;
};

const totalOf = (rows: readonly PriceRow[]): PriceRow | null =>
  best(
    rows.filter((row) => canBeTotal(row) && roleOf(row) === 'total'),
    (row) => [rankOf(row), row.emphasis],
  ) ?? unnamedTotal(rows);

const gap = (left: Rect, right: Rect) =>
  Math.abs(left.x + left.w / 2 - right.x - right.w / 2) + Math.abs(left.y + left.h / 2 - right.y - right.h / 2);

/** How near a total is to the button that pays or goes on. Nearer is larger. */
const nearness = (total: PriceRow, controls: readonly Control[]): number => {
  const pay = controls.filter(({ kind }) => kind === 'pay');
  const buttons = pay.length > 0 ? pay : controls.filter(({ kind }) => kind === 'next');
  return buttons.length === 0 ? 0 : -Math.min(...buttons.map(({ rect }) => gap(rect, total.rect)));
};

const isInBag = ({ region }: PriceRow) => region === 'summary' || region === 'cart-line';

/**
 * A summary whose total could not be found is an unread bill. Another bill elsewhere on the page, such as a
 * suggested bundle, must not be read in its place.
 */
const hidesUnreadSummary = ({ rows, total }: { readonly rows: readonly PriceRow[]; readonly total: PriceRow | null }) =>
  !total && rows.filter(({ region, struck }) => region === 'summary' && !struck).length > 1;

/**
 * Picks one bill, never two. In order: one that has rows to add up, one in the bag or the summary, the one
 * nearest the pay button, the one with most rows, the one furthest down the page.
 */
export const chooseBill = ({ rows, controls }: Observation): Bill | null => {
  const groups = groupsOf(rows).map((rows) => ({ rows, total: totalOf(rows) }));
  const isUnread = groups.some(hidesUnreadSummary);
  const bills = groups.flatMap(({ rows, total }) =>
    total && (isInBag(total) || !isUnread) ? [{ total, rows: rows.filter((row) => row !== total) }] : [],
  );
  const chosen = best(bills, ({ total, rows }) => [
    Number(rows.some(({ struck }) => !struck)),
    Number(isInBag(total)),
    nearness(total, controls),
    rows.length,
    total.rect.y,
    numberOf(total.id),
  ]);
  if (!chosen) return null;
  const lines = groups
    .filter(({ total }) => !total)
    .map(({ rows }) => rows.filter(({ region, struck }) => region === 'cart-line' && !struck))
    .filter((rows) => rows.length > 0);
  return { ...chosen, lines };
};

/** What a page lists before it shows a total: the longest list of bag lines and the longest summary. */
export const looseRows = ({ rows }: Observation): readonly PriceRow[] => {
  const longest = (region: PriceRow['region']) =>
    groupsOf(rows.filter((row) => row.region === region && !row.struck)).reduce<readonly PriceRow[]>(
      (kept, group) => (group.length > kept.length ? group : kept),
      [],
    );
  return [...longest('cart-line'), ...longest('summary')];
};
