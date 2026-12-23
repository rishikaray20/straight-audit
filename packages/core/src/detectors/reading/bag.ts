// The things in the bag, the prices they were offered at, and what the shopper did about them.
import type { CartItem, Evidence, Offer, Origin, Paise, ShopperAction } from '../../contract/index.ts';
import { THRESHOLDS } from '../thresholds.ts';
import { compareNames, type Described, mentions, type Name, nameOf } from './names.ts';
import { type Place, placesOf, seenIn, signAt } from './places.ts';

export interface Line extends Described {
  readonly ref: string;
  readonly at: string;
  /** For one piece. Unknown when a line for several pieces does not say. */
  readonly price: Paise | undefined;
  readonly origin: Origin;
}

/** The price of one piece. A line for several pieces is only used when it divides without a fraction. */
export const unitPrice = ({ unit, line, quantity }: CartItem): Paise | undefined => {
  if (unit !== undefined || line === undefined || quantity < 1) return unit;
  return line % quantity === 0 ? ((line / quantity) as Paise) : undefined;
};

const itemLines = (place: Place) =>
  seenIn([place], 'items').map(({ part, ref, at }) => ({
    ref,
    at,
    title: part.title,
    variant: part.variant,
    price: unitPrice(part),
    origin: part.origin,
  }));

const rowLines = (evidence: Evidence, place: Place) =>
  seenIn([place], 'rows')
    .filter(
      ({ part, ref }) => part.region === 'cart-line' && !part.struck && !part.minus && signAt(evidence, ref) !== 0,
    )
    .map(({ part, ref, at }) => ({
      ref,
      at,
      title: part.label,
      variant: undefined,
      price: (part.quantity ?? 1) > 1 ? undefined : part.amount,
      origin: part.origin,
    }));

/** What the bag held at one step. Free things are left out: no pattern here is about them. */
export const linesOf = (evidence: Evidence, place: Place): Line[] =>
  (place.observation.items.length > 0 ? itemLines(place) : rowLines(evidence, place))
    .filter(({ price }) => price !== 0)
    .slice(0, THRESHOLDS.bagLines)
    .map((line) => ({ ...line, name: nameOf(line.title) }));

export interface Offered extends Described {
  readonly at: string;
  readonly index: number;
  readonly offer: Offer;
}

export const offersOf = (evidence: Evidence): Offered[] =>
  placesOf(evidence, ['purchase']).flatMap(({ observation: { offer }, at }, index) =>
    offer ? [{ at, index, offer, title: offer.title, name: nameOf(offer.title), variant: offer.variant }] : [],
  );

export const wordsOf = ({ about, target }: ShopperAction) => [about ?? '', target.name, target.text].join(' ');

/** What the shopper did after one step of the purchase, up to and including the arrival at another. */
export const actionsBetween = ({ purchase }: Evidence, after: number, upTo: number): ShopperAction[] =>
  (purchase?.observations ?? []).slice(after + 1, upTo + 1).flatMap(({ actions }) => actions);

const ADDING =
  /\badd(?:ed)? (?:it |this |item )?to (?:the |my |your )?(?:bag|cart|basket)\b|\bbuy (?:it )?now\b|\b(?:cart|bag) (?:me|mein|main) (?:daa?l|jod)|\bkhareed|\bkharid|कार्ट|बैग में|खरीद/i;
export const isAdding = (action: ShopperAction) => action.did === 'click' && ADDING.test(wordsOf(action));

/** The names of what the shopper reached for. Taking something away or closing it is not asking for it. */
export const namesIn = (actions: readonly ShopperAction[]): Name[] =>
  actions.filter(({ did }) => did !== 'untick' && did !== 'dismiss').map((action) => nameOf(wordsOf(action)));

export const wasNamed = (asked: readonly Name[], name: Name) => asked.some((words) => mentions(words, name));

const LARGEST_QUANTITY = 20;
/** Two pieces cost twice as much. A page that hides the quantity must not look like a price that doubled. */
export const isMultiple = (before: number, after: number) =>
  before > 0 && after % before === 0 && after / before <= LARGEST_QUANTITY;

/** The one line that is this product, or nothing when two lines could be it. */
export const lineFor = (lines: readonly Line[], name: Name): Line | undefined => {
  const alike = lines.filter((line) => compareNames(line.name, name) === 'same');
  return alike.length === 1 ? alike[0] : undefined;
};
