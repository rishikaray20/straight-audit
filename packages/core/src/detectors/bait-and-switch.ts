import type { Evidence } from '../contract/index.ts';
import { type Draft, defineDetector, firstOfEach, quote, WHOLE_PURCHASE } from './define.ts';
import { measure } from './measures.ts';
import {
  actionsBetween,
  isAdding,
  isMultiple,
  type Line,
  linesOf,
  type Offered,
  offersOf,
  wordsOf,
} from './reading/bag.ts';
import { compareNames, nameOf, sameThing, variantsDiffer } from './reading/names.ts';
import { type Place, placesOf, seenIn } from './reading/places.ts';

interface Arrival {
  readonly offered: Offered;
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
    return [{ offered, place, index, lines: linesOf(evidence, place) }];
  });
};

const pieceOf = ({ ref, at, origin }: Line) => ({ records: [ref], at, origin });

const otherThing = (evidence: Evidence, { offered, lines }: Arrival): Draft[] => {
  const others = offersOf(evidence).filter(({ name }) => !sameThing(name, offered.name));
  const strangers = lines.filter((line) => !others.some(({ name }) => sameThing(name, line.name)));
  const [line] = strangers;
  if (!line) return [];
  const isClear = strangers.length === 1 && compareNames(line.name, offered.name) === 'different';
  return [
    {
      ...pieceOf(line),
      strength: isClear ? 'found' : 'needs-eyes',
      say: 'finding.switch.title',
      check: 'finding.switch.check',
      words: { before: quote(offered.title), after: quote(line.title) },
      measures: [],
      records: [line.ref, offered.at],
    },
  ];
};

/** The shopper may pick another size after the product page was recorded. */
const wasPicked = (evidence: Evidence, { offered, index }: Arrival, line: Line) => {
  const wanted = nameOf(line.variant ?? line.title).words;
  return actionsBetween(evidence, offered.index, index).some(
    (action) => action.did === 'choose' && nameOf(wordsOf(action)).words.some((word) => wanted.includes(word)),
  );
};

const otherVariant = (evidence: Evidence, arrival: Arrival, line: Line): Draft[] => {
  const { offered } = arrival;
  if (!variantsDiffer(offered, line) || wasPicked(evidence, arrival, line)) return [];
  return [
    {
      ...pieceOf(line),
      strength: 'found',
      say: 'finding.switch.variant',
      check: 'finding.switch.check',
      words: {
        before: quote([offered.title, offered.variant].filter(Boolean).join(', ')),
        after: quote([line.title, line.variant].filter(Boolean).join(', ')),
      },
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
  const { offered, index } = arrival;
  const { price } = offered.offer;
  if (line.price === undefined || line.price <= price || isMultiple(price, line.price)) return [];
  const isOtherSize = variantsDiffer(offered, line) && wasPicked(evidence, arrival, line);
  const isOpen = isOtherSize || isMarketplace(evidence, index);
  return [
    {
      ...pieceOf(line),
      strength: isOpen ? 'needs-eyes' : 'found',
      say: 'finding.switch.price',
      check: 'finding.switch.check',
      words: { title: quote(offered.title) },
      measures: [measure(evidence, 'before', 'amount', [offered.at]), measure(evidence, 'after', 'amount', [line.ref])],
      records: [line.ref, offered.at],
    },
  ];
};

const compareArrival = (evidence: Evidence, arrival: Arrival): Draft[] => {
  const { offered, lines } = arrival;
  const alike = lines.filter((line) => sameThing(line.name, offered.name));
  if (alike.length === 0) return otherThing(evidence, arrival);
  // Two lines of one product are two sizes of it. If either is what was offered, nothing was switched.
  const line = alike.find((one) => !variantsDiffer(offered, one)) ?? alike[0];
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
