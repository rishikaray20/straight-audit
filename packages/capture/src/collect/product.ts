// The one price a product page is about, and what is chosen beside it.
import type { Offer, Paise } from '@straight-audit/core';
import { encloses, matches } from '../page/dom.ts';
import { clean, cut } from '../page/text.ts';
import type { Entry } from './entries.ts';
import type { Facts } from './facts.ts';
import { type Handle, isTickable } from './handles.ts';
import { addsToBag } from './kinds.ts';
import { isSpotSeen } from './reading.ts';
import { readStructured } from './structured.ts';
import { variantField } from './variant.ts';
import { isCharge } from './words.ts';

export interface MainPrice {
  readonly entry: Entry;
  /** The heading of the page, empty when it has none. */
  readonly title: string;
  readonly price: Paise;
  readonly mrp?: Paise;
}

const titleSpot = ({ reading }: Facts) =>
  reading.page.spots.heading.find((spot) => spot.tag === 'h1' && isSpotSeen(reading, spot));

const sizeOf = ({ reading }: Facts, entry: Entry): number =>
  Number.parseFloat(reading.look.styleOf(entry.prices[0]?.element ?? entry.box).fontSize) || 0;

const isCandidate = (facts: Facts, entry: Entry): boolean =>
  entry.prices.length > 0 &&
  entry.prices.every(({ free }) => !free) &&
  !facts.bills().groupOf.has(entry) &&
  !facts.isBagLine(entry) &&
  !facts.choiceOf(entry) &&
  !(
    isCharge(entry.label) &&
    !/^\W*(?:mrp|price|offer price|deal price|special price|sale price|our price)\b/i.test(entry.label)
  );

/** The largest price after the title and before the next heading that starts something else. */
export const findMainPrice = (facts: Facts): MainPrice | null => {
  const title = titleSpot(facts);
  const candidates = facts.entries().filter((entry) => isCandidate(facts, entry));
  const beside = title ? candidates.filter(({ card }) => encloses(card, title.element)) : [];
  const later = title ? candidates.filter(({ prices }) => (prices[0]?.run.index ?? 0) >= title.from) : [];
  const pool = [beside, later, candidates].find((entries) => entries.length > 0) ?? [];
  const nearest = pool.slice(0, 6);
  const largest = Math.max(...nearest.map((entry) => sizeOf(facts, entry)));
  const entry = nearest.find((candidate) => sizeOf(facts, candidate) === largest);
  const [first] = entry?.prices ?? [];
  if (!entry || !first) return null;
  const listed = [...entry.struck, ...entry.prices.slice(1)].map(({ amount }) => amount);
  const mrp = Math.max(...listed, ...listPrices(nearest, entry)) as Paise;
  return {
    entry,
    title: title ? facts.names.nameOf(title) : '',
    price: first.amount,
    ...(mrp > first.amount && { mrp }),
  };
};

/** "MRP ₹1,999" can stand on a line of its own, away from the price. */
const listPrices = (nearest: readonly Entry[], main: Entry): Paise[] =>
  nearest
    .filter(
      (entry) => entry !== main && (entry.prices.length === 0 || /\bmrp\b|list price|original/i.test(entry.label)),
    )
    .flatMap(({ struck, prices }) => [...struck, ...prices].map(({ amount }) => amount));

const OFF = ':disabled, [aria-disabled="true"]';
const SOLD_OUT = /\b(?:out of stock|sold out|currently unavailable|notify me)\b/i;

const isInStock = ({ reading, handles }: Facts, said: boolean | undefined): boolean => {
  if (handles().some(({ name, spot }) => addsToBag(name) && !matches(spot.element, OFF))) return true;
  return (
    !handles().some(({ name }) => SOLD_OUT.test(name)) &&
    (said ?? !reading.lines.some(({ text }) => SOLD_OUT.test(text)))
  );
};

/** The size or colour that is chosen now. */
const chosenVariant = (facts: Facts): string => {
  const chosen = facts
    .handles()
    .filter((handle: Handle) => isTickable(handle) && handle.checked && !/\u20b9/.test(handle.name));
  return clean([...chosen.map(({ name }) => name), ...variantField(facts)].join(', '));
};

export const readOffer = (facts: Facts, main: MainPrice | null, pageTitle: string): Offer | undefined => {
  if (!main) return undefined;
  const { reading } = facts;
  const structured = readStructured(reading.page);
  const variant = chosenVariant(facts);
  const name = main.title || reading.scrub(structured.name ?? '') || main.entry.label || pageTitle;
  return {
    title: cut(clean(name), 300),
    ...(variant !== '' && { variant: cut(variant, 200) }),
    price: main.price,
    ...(structured.price !== undefined && { structured: structured.price }),
    ...(main.mrp !== undefined && { mrp: main.mrp }),
    inStock: isInStock(facts, structured.inStock),
  };
};
