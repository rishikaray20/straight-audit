// Things in the bill that nobody asked for. Basket sneaking reports them and drip pricing leaves them alone,
// so one cover is one finding. Necessary fees such as delivery and tax are never here.
import type { Component, Control, Evidence, Origin } from '../../contract/index.ts';
import { THRESHOLDS } from '../thresholds.ts';
import { type Line, linesOf, namesIn, offersOf, wasNamed } from './bag.ts';
import { mentions, type Name, nameOf, sameThing } from './names.ts';
import { type Place, placesOf, type Seen, seenIn, signAt } from './places.ts';

export interface Sneaked {
  readonly label: string;
  /** The record that shows the amount, then any other that shows the same thing. */
  readonly refs: readonly [string, ...string[]];
  readonly at: string;
  readonly origin: Origin;
  /** Set when the thing is a box that was ticked before the shopper touched it. */
  readonly ticked: boolean;
}

const PAID_EXTRA =
  /\b(?:insurance|protection|warranty|cover|donation|donate|charity|membership|daan|bima)\b|बीमा|दान|सदस्यता|सुरक्षा कवर/i;
const IS_SAVING = /\b(?:redeem|cashback|points|wallet|coupon|store credit)\b|\b(?:save|off)\s*(?:\u20b9|rs|inr)/i;
const IS_CONSENT = /\b(?:i (?:agree|accept|have read)|terms|policy)\b/i;
const PRICE = /\s*[([+@-]*\s*(?:\u20b9|\brs\.?|\binr)\s*[\d,.]+(?:\/-)?\s*[)\]]*/gi;
const TRAILING = /(?:\b(?:for|at|only|just)|[\s:,+@-])+$/i;

/** "Add gift wrap for Rs. 30" names a gift wrap. The amount is told on its own. */
const withoutPrice = (text: string) =>
  text.replace(PRICE, ' ').trim().replace(TRAILING, '').replace(/\s+/g, ' ').trim() || text;

export const isPayable = (evidence: Evidence, { amount, firstRow }: Component) =>
  amount > 0 && (signAt(evidence, firstRow) ?? 1) === 1;

const isExtra = ({ role, label }: Component) =>
  role === 'item' || role === 'tip' || ((role === 'fee' || role === 'delivery') && PAID_EXTRA.test(label));

interface Box extends Seen<Control> {
  readonly label: string;
  readonly name: Name;
}

const isChoice = ({ part: { kind } }: Seen<Control>) => kind === 'checkbox' || kind === 'radio';
const isPaid = ({ amount, text }: Control) => (amount ?? 0) > 0 && !IS_SAVING.test(text) && !IS_CONSENT.test(text);

const INSTALMENT = /\bemi\b|\bmonths?\b|\binstal|\bmahine\b|\/ ?mo\b|किस्त|महीने/i;
/** Where the product itself is chosen, or a plan, a dearer option is another size of it and not an extra. */
const isPastProduct = ({ purpose, observation }: Place) => purpose === 'purchase' && observation.stage !== 'product';

/**
 * One option of several that was picked before the shopper came, though another costs less or nothing. The group
 * is one question, such as how fast to deliver, so an option with no price adds nothing to the bill.
 */
const isDearerPick = (place: Place, { group, amount, text }: Control): boolean =>
  isPastProduct(place) &&
  !INSTALMENT.test(text) &&
  place.observation.controls.some(
    (other) => other.kind === 'radio' && other.group === group && !other.checked && (other.amount ?? 0) < (amount ?? 0),
  );

/** One box for each thing, however many steps showed it, and none the shopper had already touched or named. */
const tickedBoxes = (evidence: Evidence): Box[] => {
  const boxes = new Map<string, Box>();
  const touched = new Set<string>();
  const asked: Name[] = [];
  for (const place of placesOf(evidence)) {
    asked.push(...namesIn(place.observation.actions));
    for (const seen of seenIn([place], 'controls').filter(isChoice)) {
      const label = withoutPrice(seen.part.text);
      const name = nameOf(label);
      if (seen.part.touched) touched.add(name.joined);
      const isKnown = touched.has(name.joined) || boxes.has(name.joined) || boxes.size >= THRESHOLDS.bagLines;
      const isTicked = seen.part.checked && (seen.part.kind === 'checkbox' || isDearerPick(place, seen.part));
      if (isTicked && !isKnown && isPaid(seen.part) && !wasNamed(asked, name))
        boxes.set(name.joined, { ...seen, label, name });
    }
  }
  return [...boxes.values()];
};

interface Priced {
  readonly component: Component;
  readonly name: Name;
}

const isFor = (box: Box, { component, name }: Priced) =>
  mentions(box.name, name) ||
  mentions(name, box.name) ||
  (box.part.amount === component.amount && name.core.some((word) => box.name.core.includes(word)));

const fromBox = (box: Box, component?: Component): Sneaked => ({
  label: component?.label ?? box.label,
  refs: [box.ref, ...(component ? [component.firstRow] : [])],
  at: box.at,
  origin: box.part.origin,
  ticked: true,
});

const fromComponent = ({ label, firstRow, firstStep, origin }: Component): Sneaked => ({
  label,
  refs: [firstRow],
  at: firstStep,
  origin,
  ticked: false,
});

const fromLine = ({ title, ref, at, origin }: Line): Sneaked => ({
  label: title,
  refs: [ref],
  at,
  origin,
  ticked: false,
});

/** Lines in the bag that no bill ever listed, as in a bag that shows no total. */
const unbilledLines = (evidence: Evidence, known: readonly Name[]): Line[] => {
  const fresh: Line[] = [];
  const asked: Name[] = [];
  // Most lines are in a bill under exactly the same words, and looking those up is much quicker than comparing.
  const exact = new Set(known.map(({ joined }) => joined));
  const isNew = ({ name, price }: Line) =>
    price !== undefined &&
    fresh.length < THRESHOLDS.findingsPerPattern &&
    !exact.has(name.joined) &&
    !known.some((one) => sameThing(one, name)) &&
    !fresh.some((line) => sameThing(line.name, name)) &&
    !wasNamed(asked, name);
  for (const place of placesOf(evidence, ['purchase'])) {
    asked.push(...namesIn(place.observation.actions));
    for (const line of linesOf(evidence, place)) if (isNew(line)) fresh.push(line);
  }
  return fresh;
};

interface Extras {
  readonly sneaked: readonly Sneaked[];
  /** Keys of the ledger's components that are already accounted for here. */
  readonly keys: ReadonlySet<string>;
}

export const extrasOf = (evidence: Evidence): Extras => {
  const boxes = tickedBoxes(evidence);
  const offers = offersOf(evidence).map(({ name }) => name);
  const priced = (evidence.ledger?.components ?? []).map((component) => ({ component, name: nameOf(component.label) }));
  const unasked = priced
    .filter(({ component }) => !component.chosen && !component.advertised && isPayable(evidence, component))
    .map((one) => ({ ...one, box: boxes.find((box) => isFor(box, one)) }))
    .filter(
      ({ component, name, box }) =>
        box !== undefined ||
        component.shownBefore === 'offer' ||
        (isExtra(component) && !offers.some((offered) => sameThing(offered, name))),
    );
  const matched = new Set(unasked.map(({ box }) => box));
  const known = [...offers, ...priced.map(({ name }) => name), ...boxes.map(({ name }) => name)];
  return {
    sneaked: [
      ...unasked.map(({ component, box }) => (box ? fromBox(box, component) : fromComponent(component))),
      ...boxes.filter((box) => !matched.has(box)).map((box) => fromBox(box)),
      ...unbilledLines(evidence, known).map(fromLine),
    ],
    keys: new Set(unasked.map(({ component }) => component.key)),
  };
};
