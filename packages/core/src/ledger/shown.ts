import type { Component, Notice, Observation, Offer, PriceRow, Role } from '../contract/index.ts';
import { findPrices } from '../money/price.ts';
import { roleOf } from './roles.ts';
import { type Saying, saying, speaksOf, type Thing, thingOf } from './thing.ts';
import { likeness } from './words.ts';

/** "Free delivery above 999" names a limit, not what delivery costs. */
const LIMIT_WORDS =
  /(?<![^ ])(?:free|above|over|under|below|upto|up to|orders? of|minimum|min|muft|मुफ्त|से ऊपर|से अधिक)(?![^ ])/u;
/** "Other charges may apply" warns of every fee without naming one. */
const ANY_CHARGE =
  /(?<![^ ])(?:other|additional|extra|applicable|some|more|अन्य|अतिरिक्त) (?:\S+ )?(?:fees?|charges?|शुल्क|चार्ज)(?![^ ])/u;

const TO_COME: Partial<Readonly<Record<Notice['kind'], Role>>> = {
  'delivery-later': 'delivery',
  'tax-later': 'tax-added',
  'fee-notice': 'fee',
};

interface SaidPrice {
  readonly said: Saying;
  readonly amounts: readonly number[];
}
interface Announcement extends SaidPrice {
  readonly role: Role;
}

/** Everything one step showed that could have told the shopper a price, worked out once. */
export interface ShownPrices {
  readonly rows: readonly Thing[];
  readonly offer: SaidPrice | null;
  /** Controls and dialogs that name a price. */
  readonly offered: readonly SaidPrice[];
  readonly announced: readonly Announcement[];
}

const pricesIn = (text: string) => findPrices(text).map(({ amount }) => amount);

const isCharge = (row: PriceRow, role: Role) =>
  !row.struck && !row.free && row.amount > 0 && role !== 'total' && role !== 'subtotal';

const offerPrice = (offer: Offer): SaidPrice => ({ said: saying(offer.title), amounts: [offer.price] });

export const shownPrices = ({ rows, offer, controls, dialogs, notices }: Observation): ShownPrices => ({
  rows: rows.flatMap((row) => {
    const role = roleOf(row);
    return isCharge(row, role) ? [thingOf(row, role, row.amount)] : [];
  }),
  offer: offer ? offerPrice(offer) : null,
  offered: [
    ...controls.flatMap(({ text, amount }) =>
      amount === undefined ? [] : [{ said: saying(text), amounts: [amount] }],
    ),
    ...dialogs.map(({ text }) => ({ said: saying(text), amounts: pricesIn(text) })),
  ].filter(({ amounts }) => amounts.length > 0),
  announced: notices.flatMap(({ kind, text, amount }) => {
    const role = TO_COME[kind];
    const amounts = amount === undefined ? pricesIn(text) : [amount, ...pricesIn(text)];
    return role === undefined ? [] : [{ said: saying(text), amounts, role }];
  }),
});

/**
 * A row that charged for the same thing. A tax said to be inside the price is a promise not to add one, so it
 * does not count. Once an added tax was shown, a change in it follows from another change on the bill.
 */
const rowShows = (thing: Thing, row: Thing): boolean => {
  if (thing.role === 'tax-added') return row.role === 'tax-added';
  const isSame = row.key === thing.key || (thing.role === 'item' && likeness(row, thing) > 0);
  return isSame && row.amount * thing.pieces >= thing.amount;
};

const offerShows = (thing: Thing, { said, amounts }: SaidPrice): boolean =>
  thing.role === 'item' && likeness(said, thing) > 0 && amounts.some((price) => price * thing.pieces >= thing.amount);

/** An amount said in words covers the charge when it is the same, or larger and not a limit. */
const covers = ({ amount }: Thing, { said, amounts }: SaidPrice): boolean =>
  amounts.includes(amount) || (amounts.some((other) => other > amount) && !LIMIT_WORDS.test(said.words));

const isAnnounced = (thing: Thing, { said, role }: Announcement): boolean => {
  if (speaksOf(said, thing)) return true;
  return role === thing.role && (role !== 'fee' || ANY_CHARGE.test(said.words));
};

/** "A fee of 29 applies" names no fee, but the amount says which one it is. */
const isSameFee = (thing: Thing, { role, amounts }: Announcement) =>
  role === 'fee' && thing.role === 'fee' && amounts.includes(thing.amount);

const showsAmount = (thing: Thing, { rows, offer, offered, announced }: ShownPrices): boolean =>
  rows.some((row) => rowShows(thing, row)) ||
  (offer !== null && offerShows(thing, offer)) ||
  offered.some((price) => speaksOf(price.said, thing) && covers(thing, price)) ||
  announced.some((notice) => isSameFee(thing, notice) || (isAnnounced(thing, notice) && covers(thing, notice)));

/** Whether an earlier step showed the amount, only said that something was coming, or said nothing. */
export const shownBefore = (thing: Thing, earlier: readonly ShownPrices[]): Component['shownBefore'] => {
  if (earlier.some((step) => showsAmount(thing, step))) return 'amount';
  return earlier.some(({ announced }) => announced.some((notice) => isAnnounced(thing, notice))) ? 'notice' : 'no';
};
