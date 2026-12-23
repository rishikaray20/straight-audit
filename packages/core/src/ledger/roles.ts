import type { LedgerRow, Paise, PriceRow, Role } from '../contract/index.ts';
import { AMOUNT_LIMIT } from '../money/price.ts';
import { isBillWording, plain, WORDS } from './words.ts';

export type Sign = LedgerRow['sign'];

/** Another way to read a row. A lower weight is a likelier misreading, and only breaks ties. */
export interface Alternative {
  readonly role: Role;
  readonly sign: Sign;
  readonly weight: number;
}

/** A row of a bill with the reading it starts from and the readings it may be changed to. */
export interface Entry {
  readonly row: PriceRow;
  readonly amount: Paise;
  readonly role: Role;
  readonly sign: Sign;
  readonly alternatives: readonly Alternative[];
}

/** Rounding moves a bill by less than a rupee. Anything larger is a charge or a reduction, whatever it is called. */
const ROUND_OFF_LIMIT = 100;

type LabelRole = Role | 'saving';

/** The words before "including ..." say what the row is. The rest only describes it. */
const splitInclusion = (label: string) => {
  const match = WORDS.included.exec(label) ?? WORDS.notIncluded.exec(label);
  return match ? label.slice(0, match.index).trim() : label;
};

const taxRole = (label: string): Role =>
  WORDS.included.test(label) && !WORDS.notIncluded.test(label) ? 'tax-included' : 'tax-added';

/** A discount on a fee is a discount. A fee for using an offer is a fee. "Total after discount" is neither. */
const isDiscount = (label: string) =>
  !WORDS.fromTo.test(label) &&
  (WORDS.discountFirst.test(label) || (WORDS.discount.test(label) && !WORDS.feeLast.test(label)));

/** "Discount on total MRP" and "Total MRP discount" are discounts, though they name a sum. */
const isSubtotal = (label: string) =>
  WORDS.sellingPrice.test(label) || (WORDS.subtotal.test(label) && !isDiscount(label));

const isPayable = (label: string) => WORDS.payable.test(label) && isBillWording(label);
const isTotal = (label: string) => WORDS.total.test(label) && isBillWording(label);

/** The first test that passes decides, so the order is part of the meaning: narrow words come before wide ones. */
const TESTS: readonly (readonly [(label: string) => boolean, LabelRole])[] = [
  [(label) => WORDS.roundOff.test(label), 'round-off'],
  [isSubtotal, 'subtotal'],
  [(label) => WORDS.saving.test(label) && !WORDS.discount.test(label), 'saving'],
  [(label) => WORDS.tip.test(label), 'tip'],
  [(label) => WORDS.cover.test(label), 'item'],
  [(label) => WORDS.cod.test(label) && !WORDS.sum.test(label), 'fee'],
  [isPayable, 'total'],
  [(label) => WORDS.taxFirst.test(label), 'tax-added'],
  [isDiscount, 'discount'],
  [(label) => WORDS.delivery.test(label), 'delivery'],
  [(label) => WORDS.tax.test(label), 'tax-added'],
  [isTotal, 'total'],
  [(label) => WORDS.fee.test(label), 'fee'],
  [(label) => WORDS.listPrice.test(label), 'list-price'],
  [(label) => WORDS.quantity.test(label), 'quantity'],
  [(label) => WORDS.instalment.test(label), 'unread'],
];

const roleOfWords = (label: string): LabelRole | null => TESTS.find(([test]) => test(label))?.[1] ?? null;

const roleOfLabel = (text: string): LabelRole | null => {
  const label = plain(text);
  const head = splitInclusion(label);
  const role = roleOfWords(head);
  if (role === 'tax-added') return taxRole(label);
  if (head === label || role !== null) return role;
  return WORDS.tax.test(label) ? taxRole(label) : null;
};

/** Product titles can hold any word, so a line of the bag is only read as something else when it says nothing else. */
const isTitlePlace = ({ region }: PriceRow) => region === 'cart-line' || region === 'product';

const wordRole = (row: PriceRow): LabelRole => {
  if (plain(row.label) === '') return isTitlePlace(row) ? 'item' : 'unread';
  const role = roleOfLabel(row.label);
  return role === null || (isTitlePlace(row) && !isBillWording(row.label)) ? 'item' : role;
};

const roundingRole = ({ amount, minus }: PriceRow): Role => {
  if (Math.abs(amount) <= ROUND_OFF_LIMIT) return 'round-off';
  return minus ? 'discount' : 'fee';
};

/** What a row is called, before any arithmetic. */
export const roleOf = (row: PriceRow): Role => {
  const role = wordRole(row);
  if (role === 'saving') return 'discount';
  return role === 'round-off' ? roundingRole(row) : role;
};

const NEVER_SUMMED: ReadonlySet<Role> = new Set([
  'total',
  'subtotal',
  'list-price',
  'quantity',
  'tax-included',
  'unread',
]);

type Start = Pick<Entry, 'role' | 'sign'>;

const startOf = (row: PriceRow): Start => {
  const words = wordRole(row);
  const role = roleOf(row);
  if (row.struck) return { role: 'list-price', sign: 0 };
  if (Math.abs(row.amount) > AMOUNT_LIMIT) return { role: 'unread', sign: 0 };
  // Only one row is the total. Another one is a sum on the way there.
  if (role === 'total') return { role: 'subtotal', sign: 0 };
  if (words === 'saving' || NEVER_SUMMED.has(role) || row.region === 'option') return { role, sign: 0 };
  if (role === 'round-off') return { role, sign: row.minus ? -1 : 1 };
  return row.minus || role === 'discount' ? { role: 'discount', sign: -1 } : { role, sign: 1 };
};

const alternative = (role: Role, sign: Sign, weight: number): Alternative => ({ role, sign, weight });

/** A name nobody knows, in the summary of a bill, may be a coupon code. */
const itemChanges = (row: PriceRow) =>
  isTitlePlace(row) ? [alternative('item', 0, 4)] : [alternative('discount', -1, 3), alternative('item', 0, 4)];

/** "Round off 9.00" may go either way when the page shows no sign. */
const largeRounding = (row: PriceRow) => (wordRole(row) === 'round-off' ? [alternative('discount', -1, 1)] : []);

const CHANGES: Readonly<Record<Role, (row: PriceRow) => readonly Alternative[]>> = {
  item: itemChanges,
  quantity: () => [alternative('item', 1, 4)],
  discount: () => [alternative('discount', 0, 2)],
  'tax-included': () => [alternative('tax-added', 1, 1)],
  'tax-added': () => [alternative('tax-included', 0, 1)],
  delivery: () => [alternative('delivery', 0, 3)],
  fee: (row) => [...largeRounding(row), alternative('fee', 0, 3)],
  tip: () => [alternative('tip', 0, 2)],
  'round-off': ({ minus }) => [alternative('round-off', minus ? 1 : -1, 1), alternative('round-off', 0, 2)],
  // These stand for the goods as a whole, which is a choice of layout and not of one row.
  subtotal: () => [],
  total: () => [],
  'list-price': () => [],
  unread: () => [alternative('unread', 1, 4), alternative('discount', -1, 4)],
};

/** A row that starts outside the sum, though its role is one that could be paid for, may be put into it. */
const alternativesOf = (row: PriceRow, { role, sign }: Start): readonly Alternative[] => {
  if (row.struck || row.free || row.amount === 0 || Math.abs(row.amount) > AMOUNT_LIMIT) return [];
  if (sign !== 0 || NEVER_SUMMED.has(role)) return CHANGES[role](row);
  return [role === 'discount' ? alternative(role, -1, 1) : alternative(role, 1, 2)];
};

export const toEntry = (row: PriceRow): Entry => {
  const start = startOf(row);
  const amount = row.free ? (0 as Paise) : row.amount;
  return { row, amount, ...start, alternatives: alternativesOf(row, start) };
};
