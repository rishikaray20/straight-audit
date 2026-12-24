// Tells the lines of the bag from every other price on the page. Many shops give each line a way to take it
// out or to change how many there are. Others only write the bag down, and then it goes by where the line stands.
import { attributeOf, closest, encloses, parentOf, tagOf } from '../page/dom.ts';
import type { Names } from '../page/names.ts';
import { MOST_TOTALS, sharedWith } from './bills.ts';
import { type Entry, isWholePage } from './entries.ts';
import { type Handle, isTickable } from './handles.ts';
import { removes } from './kinds.ts';
import type { Overlay } from './overlays.ts';
import { isSpotSeen, type Reading } from './reading.ts';
import { headToken } from './titles.ts';
import { isBillWord, namesBag, offersToAdd, tellsHowMany } from './words.ts';

const LEVELS = 6;
const LISTED = 'li, tr, article, [role="listitem"], [role="row"]';
/** A product page has a button for the bag and one to buy at once. A page full of them is a list of products. */
const MOST_ADDING = 2;
/** Each line is held against these too. */
const MOST_COMPARED = 40;

/** A minus and a plus around a number. */
const hasStepper = (near: readonly Handle[]): boolean => {
  const says = (words: RegExp) =>
    near.some(({ name, spot }) => words.test(name) || words.test(attributeOf(spot.element, 'aria-label') ?? ''));
  return says(/^[-\u2212\u2013]$|\bdecrease\b|\breduce\b/iu) && says(/^\+$|\bincrease\b|\badd one\b/iu);
};

export interface Shelf {
  readonly reading: Reading;
  readonly names: Names;
  readonly entries: readonly Entry[];
  /** Lines named as a total. */
  readonly totals: readonly Entry[];
  /** Buttons that put the product of this page in the bag. Those of suggested products are left out. */
  readonly adding: readonly Handle[];
  readonly placeOf: (entry: Entry) => Overlay | undefined;
  /** In the header or the footer, or among things the shop suggests. */
  readonly isAround: (entry: Entry) => boolean;
}

/** "How many" is asked beside the button that adds a product too, before anything is in the bag. */
const isBesideAdding = ({ adding, totals }: Shelf, { card }: Entry): boolean => {
  let box: Element | null = card;
  for (let up = 0; box && up < LEVELS && !isWholePage(box); up += 1) {
    const around = box;
    if (totals.slice(0, MOST_TOTALS).some((total) => encloses(around, total.box))) return false;
    if (adding.slice(0, MOST_COMPARED).some(({ spot }) => encloses(around, spot.element))) return true;
    box = parentOf(box);
  }
  return totals.length === 0 && adding.length > 0 && adding.length <= MOST_ADDING;
};

/** Whether the page, or the drawer that is open over it, says that it is the bag. */
const saysBag = ({ reading, names }: Shelf, place: Overlay | undefined): boolean =>
  place
    ? namesBag(place.head)
    : reading.page.spots.heading.some(
        (spot) => /^h[12]$/.test(spot.tag) && namesBag(names.textIn(spot)) && isSpotSeen(reading, spot),
      );

/** What is known about one place where a bag can be written down: the page, or a drawer over it. */
interface Place {
  readonly isBag: boolean;
  /** The boxes of its bills. What stands in one of them is a line of the bill already. */
  readonly bills: readonly Element[];
}

const readPlace = (shelf: Shelf, place: Overlay | undefined): Place => {
  const here = shelf.entries.filter((entry) => shelf.placeOf(entry) === place);
  const totals = here.filter((entry) => shelf.totals.includes(entry)).slice(0, MOST_TOTALS);
  return { isBag: saysBag(shelf, place), bills: totals.map((total) => sharedWith(total, here) ?? total.box) };
};

/**
 * A line with nothing to press. It has a name of its own, it stands beside a bill and not in it, and it says
 * how many there are, or the page says that this is the bag.
 */
const isWrittenDown = (shelf: Shelf, entry: Entry, { isBag, bills }: Place): boolean => {
  if (entry.prices.length === 0 || isBillWord(entry.label) || (!isBag && bills.length === 0)) return false;
  if (bills.some((bill) => encloses(bill, entry.box))) return false;
  if (entry.words.some(({ text }) => tellsHowMany(text))) return true;
  if (!isBag || bills.length === 0) return false;
  return headToken(shelf.reading, entry) !== undefined || closest(entry.box, LISTED) !== null;
};

export const createBagTest = (shelf: Shelf) => {
  const places = new Map<Overlay | undefined, Place>();
  const placeFor = (at: Overlay | undefined): Place => {
    const place = places.get(at) ?? readPlace(shelf, at);
    places.set(at, place);
    return place;
  };
  return (entry: Entry, near: readonly Handle[], asksHowMany: boolean): boolean => {
    if (tagOf(entry.card) === 'body') return false;
    if (near.some(({ name }) => removes(name))) return true;
    if ((asksHowMany || hasStepper(near)) && !isBesideAdding(shelf, entry)) return true;
    const at = shelf.placeOf(entry);
    if (at?.isStep === false || near.some((handle) => isTickable(handle) || offersToAdd(handle.name))) return false;
    return isWrittenDown(shelf, entry, placeFor(at)) && !shelf.isAround(entry);
  };
};
