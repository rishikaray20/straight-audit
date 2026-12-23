// Follows one price from step to step and reports where it went up without the shopper asking for it.
import type { Evidence, LedgerRow, Observation, Origin } from '../../contract/index.ts';
import { THRESHOLDS } from '../thresholds.ts';
import {
  actionsBetween,
  isMultiple,
  type Line,
  lineFor,
  linesOf,
  namesIn,
  type Offered,
  offersOf,
  wasNamed,
  wordsOf,
} from './bag.ts';
import { type Described, type Name, nameOf, sameThing, variantsDiffer } from './names.ts';
import { type Place, partAt, placesOf, stepAt } from './places.ts';

export interface Rise {
  readonly label: string;
  readonly before: string;
  readonly after: string;
  readonly at: string;
  readonly origin: Origin;
  /** Set when a person has to say whether the rise was fair. */
  readonly doubt: 'marketplace' | 'said-later' | null;
}

interface Known extends Described {
  readonly ref: string;
  readonly price: number;
}

const hasNotice = ({ purchase }: Evidence, upTo: number, kind: Observation['notices'][number]['kind']) =>
  (purchase?.observations ?? [])
    .slice(0, upTo + 1)
    .some(({ notices }) => notices.some((notice) => notice.kind === kind));

const uniqueRises = (rises: readonly Rise[], evidence: Evidence) => {
  const amounts = ({ before, after }: Rise) =>
    [before, after].map((ref) => partAt(evidence, 'rows', ref)?.amount ?? ref);
  const seen = new Set<string>();
  return rises.filter((rise) => {
    const key = JSON.stringify([rise.label.toLowerCase(), ...amounts(rise)]);
    return !seen.has(key) && seen.add(key);
  });
};

/** Another size may cost more. That is a different thing in the bag, which bait and switch looks at. */
const roseTo = (known: Known, line: Line | undefined): line is Line =>
  line?.price !== undefined &&
  line.price > known.price &&
  !isMultiple(known.price, line.price) &&
  !variantsDiffer(known, line);

/** The bag often leaves out the size that the product page gave, so the last one known is kept. */
const toKnown = ({ title, name, variant, ref, price }: Line, known: readonly Known[]): Known[] =>
  price === undefined
    ? []
    : [{ title, name, variant: variant ?? known.find((one) => sameThing(one.name, name))?.variant, ref, price }];

const asKnown = ({ title, name, variant, at, offer }: Offered): Known => ({
  title,
  name,
  variant,
  ref: at,
  price: offer.price,
});

/** Compares each thing in the bag with the last price shown for it, from the product page onwards. */
export const itemRises = (evidence: Evidence): Rise[] => {
  const offers = offersOf(evidence);
  const rises: Rise[] = [];
  let known: Known[] = [];
  for (const [index, place] of placesOf(evidence, ['purchase']).entries()) {
    const lines = linesOf(evidence, place);
    const doubt = hasNotice(evidence, index, 'marketplace-seller') ? 'marketplace' : null;
    for (const thing of known) {
      const line = lineFor(lines, thing.name);
      if (roseTo(thing, line))
        rises.push({ label: thing.title, before: thing.ref, after: line.ref, at: line.at, origin: line.origin, doubt });
    }
    const offer = offers.find((offered) => offered.index === index);
    const fresh = [...lines.flatMap((line) => toKnown(line, known)), ...(offer ? [asKnown(offer)] : [])];
    const others = known.filter(({ name }) => !fresh.some((one) => sameThing(one.name, name)));
    known = [...fresh, ...others].slice(0, 2 * THRESHOLDS.bagLines);
  }
  return uniqueRises(rises, evidence);
};

const DELIVERY_CHOICE = /deliver|shipping|express|standard|cash on|\bcod\b|डिलीवरी/i;

const wasPicked = (evidence: Evidence, { row, name, place }: Fee, since: number) => {
  const actions = actionsBetween(evidence, since, place.observation.seq);
  return (
    wasNamed(namesIn(actions), name) ||
    (row.role === 'delivery' &&
      actions.some((action) => action.did !== 'type' && DELIVERY_CHOICE.test(wordsOf(action)))) ||
    place.observation.controls.some(
      ({ kind, checked, touched, amount }) => kind === 'radio' && checked && touched && amount === row.amount,
    )
  );
};

interface Fee {
  readonly row: LedgerRow;
  readonly name: Name;
  readonly index: number;
  readonly place: Place;
}

const isFee = ({ role, sign, amount }: LedgerRow) =>
  (role === 'fee' || role === 'delivery') && (sign === 1 || amount === 0);

const feesOf = (evidence: Evidence): Fee[] =>
  placesOf(evidence, ['purchase']).flatMap((place, index) =>
    (stepAt(evidence, place.at)?.readings[0]?.rows ?? [])
      .filter(isFee)
      .map((row) => ({ row, index, place, name: nameOf(row.label) })),
  );

/** There is one delivery charge whatever it is called. Any other fee is known by its words. */
const feeKey = ({ row, name }: Fee) => (row.role === 'delivery' ? 'delivery' : `fee ${name.joined}`);

const toFeeRise = (evidence: Evidence, last: Fee, fee: Fee): Rise[] => {
  const { row, index, place } = fee;
  if (row.amount <= last.row.amount || wasPicked(evidence, fee, last.index)) return [];
  const wasSaid = hasNotice(evidence, index, row.role === 'delivery' ? 'delivery-later' : 'fee-notice');
  return [
    {
      label: row.label,
      before: last.row.row,
      after: row.row,
      at: place.at,
      origin: partAt(evidence, 'rows', row.row)?.origin ?? { from: 'unknown', why: 'no-stack' },
      doubt: wasSaid ? 'said-later' : null,
    },
  ];
};

/** A fee that was shown lower, or as free, at an earlier step. Tax is left out: it follows the other prices. */
export const feeRises = (evidence: Evidence): Rise[] => {
  const rises = [...Map.groupBy(feesOf(evidence), feeKey).values()].flatMap((fees) =>
    fees.flatMap((fee, position) => {
      const last = fees[position - 1];
      return last && last.index < fee.index ? toFeeRise(evidence, last, fee) : [];
    }),
  );
  return uniqueRises(rises, evidence);
};
