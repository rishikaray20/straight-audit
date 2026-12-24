import type { Evidence, Measure, Paise } from '../contract/index.ts';
import { type Draft, defineDetector, firstOfEach, quote, WHOLE_PURCHASE } from './define.ts';
import { measure } from './measures.ts';
import {
  actionsBetween,
  isAdding,
  isMultiple,
  type Line,
  linesOf,
  namesIn,
  type Offered,
  offersOf,
  wasNamed,
} from './reading/bag.ts';
import {
  compareNames,
  type Described,
  isLessOf,
  mentions,
  nameOf,
  sameThing,
  variantsDiffer,
} from './reading/names.ts';
import { hasRefused, type Wanted, wantedOf, wasPressed } from './reading/picks.ts';
import { type Place, partAt, placesOf, seenIn, stepAt } from './reading/places.ts';

interface Arrival {
  readonly offered: Offered;
  /** The same product, in the size and colour the shopper went on to choose. */
  readonly wanted: Wanted;
  readonly place: Place;
  readonly index: number;
  readonly lines: readonly Line[];
}

/** Recordings made by hand may hold no clicks at all. Then going from a product to the bag has to be enough. */
const wasAdded = (evidence: Evidence, { index: from }: Offered, to: number) => {
  const all = (evidence.purchase?.observations ?? []).flatMap(({ actions }) => actions);
  return all.length === 0 || actionsBetween(evidence, from - 1, to).some(isAdding);
};

const isBag = ({ observation }: Place) =>
  observation.stage !== 'product' || observation.actions.some((action) => isAdding(action));

/** Pairs each product with the first bag seen after it, and before another product was looked at. */
const arrivals = (evidence: Evidence): Arrival[] => {
  const places = placesOf(evidence, ['purchase']);
  return offersOf(evidence).flatMap((offered, position, offers) => {
    const until = offers[position + 1]?.index ?? places.length - 1;
    const index = places.findIndex(
      (place, at) => at >= offered.index && at <= until && isBag(place) && linesOf(evidence, place).length > 0,
    );
    const place = places[index];
    if (!place || !wasAdded(evidence, offered, index)) return [];
    const wanted = wantedOf(evidence, offered, index);
    return [{ offered, wanted, place, index, lines: linesOf(evidence, place) }];
  });
};

const pieceOf = ({ ref, at, origin }: Line) => ({ records: [ref], at, origin });

/** What was asked for one piece, what the bag asks, and how much more that is. Nothing when it is not more. */
const riseIn = (evidence: Evidence, { offered }: Arrival, { ref, price }: Line): Measure[] =>
  price === undefined || price <= offered.offer.price || isMultiple(offered.offer.price, price)
    ? []
    : [
        measure(evidence, 'before', 'amount', [offered.at]),
        measure(evidence, 'after', 'amount', [ref]),
        measure(evidence, 'rise', 'difference', [ref, offered.at]),
      ];

/** An extra that is offered on this page, or that the shopper reached for, came beside the thing and not in its place. */
const isBeside = (evidence: Evidence, { place, index }: Arrival, { name }: Line): boolean =>
  wasNamed(namesIn(actionsBetween(evidence, -1, index)), name) ||
  place.observation.controls.some(
    ({ kind, text }) => (kind === 'checkbox' || kind === 'radio') && mentions(nameOf(text), name),
  );

/** What the bill asks for a line, for all its pieces. */
const paidFor = (evidence: Evidence, { ref, price = 0 as Paise }: Line): number => {
  const item = partAt(evidence, 'items', ref);
  return item ? (item.line ?? price * item.quantity) : price;
};

/** What the total asks beyond these lines. When it is the price of what was clicked, that is still in the bag. */
const restOfBill = (evidence: Evidence, { place }: Arrival, strangers: readonly Line[]): number => {
  const total = stepAt(evidence, place.at)?.readings[0]?.total ?? 0;
  return total - strangers.reduce((sum, line) => sum + paidFor(evidence, line), 0);
};

const otherThing = (evidence: Evidence, arrival: Arrival): Draft[] => {
  const { offered, wanted, lines } = arrival;
  const others = offersOf(evidence).filter(({ name }) => !sameThing(name, offered.name));
  const strangers = lines.filter(
    (line) => !others.some(({ name }) => sameThing(name, line.name)) && !isBeside(evidence, arrival, line),
  );
  const [line] = strangers;
  const rest = restOfBill(evidence, arrival, strangers);
  if (!line || (rest > 0 && isMultiple(offered.offer.price, rest))) return [];
  const isNamed = compareNames(line.name, offered.name) === 'different' || isLessOf(line.name, wanted);
  // With this much more on the bill, what was clicked may be on a line that could not be read.
  const isClear = isNamed && rest < offered.offer.price;
  return [
    {
      ...pieceOf(line),
      strength: strangers.length === 1 && isClear ? 'found' : 'needs-eyes',
      say: 'finding.switch.title',
      check: 'finding.switch.check',
      words: { before: quote(offered.title), after: quote(line.title) },
      measures: riseIn(evidence, arrival, line),
      records: [line.ref, offered.at],
    },
  ];
};

const isOther = (wanted: Wanted, line: Line) => variantsDiffer(wanted, line) || hasRefused(wanted, line);

const fullName = ({ title, variant }: Described) => quote([title, variant].filter(Boolean).join(', '));

const otherVariant = (evidence: Evidence, { offered, wanted, index }: Arrival, line: Line): Draft[] => {
  if (!wanted.isKnown || !isOther(wanted, line) || wasPressed(evidence, offered, index, line)) return [];
  return [
    {
      ...pieceOf(line),
      strength: 'found',
      say: 'finding.switch.variant',
      check: 'finding.switch.check',
      words: { before: fullName(wanted), after: fullName(line) },
      measures: [],
      records: [line.ref, offered.at],
    },
  ];
};

const isMarketplace = (evidence: Evidence, upTo: number) =>
  seenIn(placesOf(evidence, ['purchase']).slice(0, upTo + 1), 'notices').some(
    ({ part }) => part.kind === 'marketplace-seller',
  );

const dearer = (evidence: Evidence, arrival: Arrival, line: Line): Draft[] => {
  const { offered, wanted, index } = arrival;
  const { price } = offered.offer;
  if (line.price === undefined || line.price <= price || isMultiple(price, line.price)) return [];
  // The price was read before the choice was made, and another size may cost more.
  const isOtherSize = wanted.isChanged || wasPressed(evidence, offered, index, line);
  const isOpen = isOtherSize || isMarketplace(evidence, index);
  return [
    {
      ...pieceOf(line),
      strength: isOpen ? 'needs-eyes' : 'found',
      say: 'finding.switch.price',
      check: 'finding.switch.check',
      words: { title: quote(offered.title) },
      measures: riseIn(evidence, arrival, line),
      records: [line.ref, offered.at],
    },
  ];
};

const compareArrival = (evidence: Evidence, arrival: Arrival): Draft[] => {
  const { offered, wanted, lines } = arrival;
  const alike = lines.filter(({ name }) => sameThing(name, offered.name) && !isLessOf(name, wanted));
  if (alike.length === 0) return otherThing(evidence, arrival);
  // Two lines of one product are two sizes of it. If either is what was asked for, nothing was switched.
  const line = alike.find((one) => !isOther(wanted, one)) ?? alike[0];
  return line ? [...otherVariant(evidence, arrival, line), ...dearer(evidence, arrival, line)] : [];
};

/** The page said it was in stock, then said otherwise once the shopper had asked for it. */
const soldOut = (evidence: Evidence): Draft[] => {
  const offers = offersOf(evidence);
  return seenIn(placesOf(evidence, ['purchase']), 'notices')
    .filter(({ part }) => part.kind === 'out-of-stock')
    .flatMap(({ part, ref, at, observation }) => {
      const index = evidence.purchase?.observations.indexOf(observation) ?? 0;
      const offered = offers.findLast((offer) => offer.index < index);
      if (!offered?.offer.inStock || (observation.stage === 'product' && !wasAdded(evidence, offered, index)))
        return [];
      return [
        {
          strength: 'needs-eyes',
          say: 'finding.switch.stock',
          check: 'finding.switch.stock.check',
          words: { title: quote(offered.title), notice: quote(part.text) },
          measures: [measure(evidence, 'price', 'amount', [offered.at])],
          records: [ref, offered.at],
          at,
          origin: part.origin,
        } satisfies Draft,
      ];
    });
};

export const baitAndSwitch = defineDetector({
  pattern: 'bait-and-switch',
  requires: [...WHOLE_PURCHASE, 'person-needed'],
  question: 'question.bait-and-switch',
  look: (evidence) =>
    firstOfEach(
      [...arrivals(evidence).flatMap((arrival) => compareArrival(evidence, arrival)), ...soldOut(evidence)],
      ({ say, words }) => JSON.stringify([say, words]),
    ),
});
