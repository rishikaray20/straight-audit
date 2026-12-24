import type { Component, Control, Notice, Observation, Offer, PriceRow, Role } from '../contract/index.ts';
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
/** Something the shopper may take or leave. Its price is no charge as long as it is left. */
interface Option extends SaidPrice {
  readonly isTaken: boolean;
}

/** Everything one step showed that could have told the shopper a price, worked out once. */
export interface ShownPrices {
  readonly rows: readonly Thing[];
  readonly offer: SaidPrice | null;
  /** Controls and dialogs that name a price without asking whether the shopper wants it. */
  readonly told: readonly SaidPrice[];
  readonly options: readonly Option[];
  readonly announced: readonly Announcement[];
}

const pricesIn = (text: string) => findPrices(text).map(({ amount }) => amount);

const isCharge = (row: PriceRow, role: Role) =>
  !row.struck && !row.free && row.amount > 0 && role !== 'total' && role !== 'subtotal';

const offerPrice = (offer: Offer): SaidPrice => ({ said: saying(offer.title), amounts: [offer.price] });

/**
 * A radio that is not picked was left only when another one of its group was picked. Shops draw their own radios,
 * and when none looks picked, the page does not say which one is.
 */
const isLeft = ({ kind, checked, group }: Control, controls: readonly Control[]): boolean =>
  kind === 'checkbox' ? !checked : !checked && controls.some((other) => other.group === group && other.checked);
const isChoice = ({ kind }: Control) => kind === 'checkbox' || kind === 'radio';

/** The price of a box to tick is often a line of its own, which looks like a line of the bill. */
const optionRow = (row: PriceRow, controls: readonly Control[]): Option => {
  const thing = thingOf(row, roleOf(row), row.amount);
  const own = controls.filter((control) => isChoice(control) && speaksOf(saying(control.text), thing));
  return {
    said: saying(row.label),
    amounts: [row.amount],
    isTaken: own.length === 0 || own.some((control) => !isLeft(control, controls)),
  };
};

const optionsIn = ({ rows, controls, dialogs }: Observation): Option[] => [
  ...controls
    .filter((control) => isChoice(control) || control.kind === 'accept')
    .map((control) => ({
      said: saying(control.text),
      amounts: control.amount === undefined ? [] : [control.amount],
      isTaken: isChoice(control) && !isLeft(control, controls),
    })),
  ...dialogs
    .filter(({ asks }) => asks === 'upsell')
    .map(({ text }) => ({ said: saying(text), amounts: pricesIn(text), isTaken: false })),
  ...rows.filter((row) => row.region === 'option' && isCharge(row, roleOf(row))).map((row) => optionRow(row, controls)),
];

const toldIn = ({ controls, dialogs }: Observation): SaidPrice[] => [
  ...controls
    .filter((control) => !isChoice(control) && control.kind !== 'accept')
    .flatMap(({ text, amount }) => (amount === undefined ? [] : [{ said: saying(text), amounts: [amount] }])),
  ...dialogs
    .filter(({ asks }) => asks !== 'upsell')
    .map(({ text }) => ({ said: saying(text), amounts: pricesIn(text) })),
];

const hasPrice = ({ amounts }: SaidPrice) => amounts.length > 0;

export const shownPrices = (seen: Observation): ShownPrices => ({
  rows: seen.rows.flatMap((row) => {
    const role = roleOf(row);
    return isCharge(row, role) && row.region !== 'option' ? [thingOf(row, role, row.amount)] : [];
  }),
  offer: seen.offer ? offerPrice(seen.offer) : null,
  told: toldIn(seen).filter(hasPrice),
  options: optionsIn(seen).filter(hasPrice),
  announced: seen.notices.flatMap(({ kind, text, amount }) => {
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
  // "On small orders ₹40 is charged" and "Small order charge ₹40" are one fee: its own words, and its amount.
  if (thing.role === 'fee' && row.amount === thing.amount && thing.feeWords.size > 0 && speaksOf(row, thing))
    return true;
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

const showsAmount = (thing: Thing, { rows, offer, told, announced }: ShownPrices): boolean =>
  rows.some((row) => rowShows(thing, row)) ||
  (offer !== null && offerShows(thing, offer)) ||
  told.some((price) => speaksOf(price.said, thing) && covers(thing, price)) ||
  announced.some((notice) => isSameFee(thing, notice) || (isAnnounced(thing, notice) && covers(thing, notice)));

/** How the option for this very thing stood when it was last seen, or nothing when there was none. */
const lastOption = (thing: Thing, earlier: readonly ShownPrices[]): 'taken' | 'left' | undefined => {
  const prices = [thing.amount, Math.round(thing.amount / thing.pieces)];
  const own = earlier
    .map(({ options }) =>
      options.filter(({ said, amounts }) => speaksOf(said, thing) && prices.some((one) => amounts.includes(one))),
    )
    .findLast((options) => options.length > 0);
  if (!own) return undefined;
  return own.some(({ isTaken }) => isTaken) ? 'taken' : 'left';
};

export const shownBefore = (thing: Thing, earlier: readonly ShownPrices[]): Component['shownBefore'] => {
  const option = lastOption(thing, earlier);
  if (option === 'taken' || earlier.some((step) => showsAmount(thing, step))) return 'amount';
  if (option === 'left') return 'offer';
  return earlier.some(({ announced }) => announced.some((notice) => isAnnounced(thing, notice))) ? 'notice' : 'no';
};
