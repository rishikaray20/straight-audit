// What earlier steps already showed. Many checkouts print only a total at the later steps. Comparing that
// total with what the bag listed says exactly how much was added without a word.
import type { Observation } from '../contract/index.ts';
import { askedIn, countAdded } from './chosen.ts';
import type { Entry } from './roles.ts';
import { likeness, phrase } from './words.ts';

export interface Known {
  /** What the last bill charged for. Rows keep the ids of the step that showed them. */
  readonly bag: readonly Entry[];
  /** Products looked at since that bill, latest first. */
  readonly offers: readonly Entry[];
  /** How often something was put in the bag since that bill. */
  readonly added: number;
}

export const NOTHING_KNOWN: Known = { bag: [], offers: [], added: 0 };
const MOST_OFFERS = 2;
/** The contract's limit for a label. A title may be longer. */
const MOST_LETTERS = 200;

/** A row from an earlier step may be dropped, as when the shopper took it out. A reduction may not: losing one costs money. */
const carried = (entry: Entry): Entry => ({
  ...entry,
  alternatives: entry.sign === 1 ? [{ role: entry.role, sign: 0, weight: 4 }] : [],
});

/** The row on a product page that shows the offer's price, named after the product. */
const offerEntry = ({ offer, rows }: Observation): Entry | null => {
  if (!offer || offer.price <= 0) return null;
  const prices = rows.filter(({ struck, amount }) => !struck && amount === offer.price);
  const row = prices.find((price) => likeness(phrase(price.label), phrase(offer.title)) > 0) ?? prices[0];
  if (!row) return null;
  const label = offer.title.slice(0, MOST_LETTERS).toWellFormed();
  return { row: { ...row, label }, amount: offer.price, role: 'item', sign: 1, alternatives: [] };
};

export const learnOffer = (known: Known, observation: Observation): Known => {
  const entry = offerEntry(observation);
  if (!entry) return known;
  const others = known.offers.filter(({ row }) => row.label !== entry.row.label);
  return { ...known, offers: [entry, ...others].slice(0, MOST_OFFERS) };
};

export const learnBill = (charged: readonly Entry[]): Known => ({ ...NOTHING_KNOWN, bag: charged.map(carried) });

/** What the shopper did on the way to an observation, which counts before its bill is read. */
export const learnActions = (known: Known, observation: Observation): Known => ({
  ...known,
  added: known.added + countAdded(askedIn([observation])),
});

/** More was added than the product pages seen explain, so the bag may rightly cost more than what is known. */
export const hasGrown = ({ offers, added }: Known): boolean => added > offers.length;

/** The lists that could stand behind a total, likeliest first: the bag, then the bag with what was looked at since. */
export const listsKnown = ({ bag, offers }: Known): readonly (readonly Entry[])[] => {
  const withOffers = [...offers.map((offer) => [...bag, offer]), ...(offers.length > 1 ? [[...bag, ...offers]] : [])];
  return bag.length > 0 ? [bag, ...withOffers] : withOffers;
};
