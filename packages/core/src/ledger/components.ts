import { type Component, LIST_LIMIT, type Observation, type Offer, type Paise } from '../contract/index.ts';
import { type Asked, askedIn, countAdded, linesOfProduct, wasAskedFor } from './chosen.ts';
import { isStandIn, MOST_PIECES } from './goods.ts';
import type { Entry } from './roles.ts';
import { type ShownPrices, shownBefore, shownPrices } from './shown.ts';
import type { SettledStep } from './step.ts';
import { type Thing, thingOf } from './thing.ts';
import { likeness, phrase, sumsOf } from './words.ts';

/** Titles are compared word by word, so only this many that did not match by name are tried. */
const MOST_ALIKE = 50;

/** A line of a bill together with its words. */
interface Line extends Thing {
  readonly entry: Entry;
}

/**
 * A component on its way. What earlier steps showed of it is looked up last, only for the components that are
 * kept, because that is a search through every page before it.
 */
interface Draft extends Omit<Component, 'shownBefore'> {
  /** The line it started from, and the index of that step. */
  readonly line: Line;
  readonly at: number;
}

/** A thing being followed. When its amount changes a new component with the same key takes over. */
interface Live {
  readonly line: Line;
  readonly component: Draft;
}

interface Progress {
  readonly components: readonly Draft[];
  readonly live: readonly Live[];
  /** The last step that listed a bag, or -1. */
  readonly lastListed: number;
}

const toLine = (entry: Entry): Line => ({ ...thingOf(entry.row, entry.role, entry.amount), entry });

type Test = (line: Line, live: Live) => boolean;
const sameKey: Test = (line, live) => line.key === live.line.key;
const sameAmount: Test = (line, live) => line.amount === live.line.amount;
const alike: Test = (line, live) => line.role === 'item' && live.line.role === 'item' && likeness(line, live.line) > 0;

/** Closest matches are paired first, each thing once, so two lines with one name stay two things. */
const PASSES: readonly { readonly isMatch: Test; readonly most: number }[] = [
  { isMatch: (line, live) => sameKey(line, live) && sameAmount(line, live), most: LIST_LIMIT },
  { isMatch: sameKey, most: LIST_LIMIT },
  { isMatch: (line, live) => sameAmount(line, live) && alike(line, live), most: MOST_ALIKE },
  { isMatch: alike, most: MOST_ALIKE },
];

const pairUp = (lines: readonly Line[], live: readonly Live[]): ReadonlyMap<Line, Live> => {
  const pairs = new Map<Line, Live>();
  let free = [...live];
  for (const { isMatch, most } of PASSES) {
    for (const line of lines.filter((candidate) => !pairs.has(candidate)).slice(0, most)) {
      const match = free.slice(0, most).find((known) => isMatch(line, known));
      if (!match) continue;
      pairs.set(line, match);
      free = free.filter((known) => known !== match);
    }
  }
  return pairs;
};

/** What is known at one step, worked out once for all its lines. */
interface Scene {
  readonly observation: string;
  readonly at: number;
  readonly asked: Asked;
  readonly offers: readonly Offer[];
  readonly goods: readonly Line[];
  /** The goods that were not there before, in reading order. */
  readonly newGoods: readonly Line[];
  /** The offer that a line of the bag comes from. */
  readonly products: ReadonlyMap<Line, Offer>;
}

const isPriceOf = ({ price }: Offer, { amount, pieces }: Line) => amount === price || amount === price * pieces;

/** A lone line at the price just seen is that product, even under another name. */
const productsIn = (goods: readonly Line[], offers: readonly Offer[]): ReadonlyMap<Line, Offer> => {
  const products = new Map<Line, Offer>();
  const titles = new Map(offers.toReversed().map((offer) => [offer.title, offer]));
  for (const offer of titles.values())
    for (const line of linesOfProduct(phrase(offer.title), goods)) products.set(line, offer);
  const [only, ...rest] = goods;
  const same = only && rest.length === 0 && products.size === 0 && offers.findLast((offer) => isPriceOf(offer, only));
  if (only && same) products.set(only, same);
  return products;
};

/** With no product page on record, only the number of times something was added can speak for a line. */
const isAddedUnseen = (line: Line, { offers, at, asked, newGoods }: Scene): boolean => {
  if (at === 0) return true;
  return offers.length === 0 && newGoods.indexOf(line) < Math.max(1, countAdded(asked));
};

const isLoneAddition = ({ goods, newGoods, asked }: Scene) =>
  goods.length === 1 && newGoods.length === 1 && countAdded(asked) > 0;

/** A sum with no names is taken as the shopper's own goods when the products seen can add up to it. */
const isSumOfOffers = ({ amount }: Line, { offers }: Scene): boolean => {
  const prices = offers.map(({ price }) => price).filter((price) => price > 0);
  const isMultiple = prices.some((price) => amount % price === 0 && amount / price <= MOST_PIECES);
  return isMultiple || sumsOf(prices).has(amount);
};

const wasChosen = (line: Line, scene: Scene): boolean => {
  // A sum with no names is only read as goods when nothing known says it should be less.
  if (isStandIn(line)) return true;
  if (wasAskedFor(line, scene.asked)) return true;
  if (line.role !== 'item') return false;
  return scene.products.has(line) || isAddedUnseen(line, scene) || isLoneAddition(scene);
};

const isAdvertised = (line: Line, scene: Scene): boolean => {
  if (isStandIn(line)) return isSumOfOffers(line, scene);
  const offer = scene.products.get(line);
  return offer !== undefined && isPriceOf(offer, line);
};

/** Only rounding can go either way under one name, so only rounding is kept with its sign. */
const signedAmount = ({ role, sign, amount }: Entry) =>
  (role === 'round-off' && sign === -1 ? -amount : amount) as Paise;

const startComponent = (line: Line, key: string, scene: Scene): Draft => {
  const { entry } = line;
  return {
    key,
    label: entry.row.label,
    role: entry.role,
    amount: signedAmount(entry),
    firstRow: entry.row.id,
    firstStep: scene.observation,
    lastStep: scene.observation,
    chosen: wasChosen(line, scene),
    advertised: isAdvertised(line, scene),
    origin: entry.row.origin,
    line,
    at: scene.at,
  };
};

/** Two lines with one name in one bag are two things, told apart by a number. */
const freshKey = (base: string, used: ReadonlySet<string>): string => {
  let key = base;
  for (let count = 2; used.has(key); count += 1) key = `${base} #${count}`;
  return key;
};

/** A thing whose amount changed starts again. The goods stay chosen: what the shopper picked did not change. */
const goOn = (line: Line, { component }: Live, scene: Scene): Live => {
  if (component.amount === signedAmount(line.entry))
    return { line, component: { ...component, lastStep: scene.observation } };
  const next = startComponent(line, component.key, scene);
  const chosen = next.chosen || (line.role === 'item' && component.chosen);
  return { line, component: { ...next, label: component.label, chosen } };
};

const nameOf = ({ key, firstStep }: Draft) => `${firstStep} ${key}`;

const update = (all: readonly Draft[], live: readonly Live[]): readonly Draft[] => {
  const current = new Map(live.map(({ component }) => [nameOf(component), component]));
  const known = all.map((component) => current.get(nameOf(component)) ?? component);
  const names = new Set(all.map(nameOf));
  return [...known, ...[...current].flatMap(([name, component]) => (names.has(name) ? [] : [component]))];
};

/** A sum that the goods already followed account for adds nothing new. */
const isAccountedFor = (line: Line, live: readonly Live[]) =>
  isStandIn(line) &&
  sumsOf(live.filter((known) => known.line.role === 'item').map((known) => known.line.amount)).has(line.amount);

const sceneAt = (
  observations: readonly Observation[],
  index: number,
  since: number,
  lines: readonly Line[],
  pairs: ReadonlyMap<Line, Live>,
): Scene => {
  const offers = observations.slice(0, index + 1).flatMap(({ offer }) => (offer ? [offer] : []));
  const goods = lines.filter(({ role }) => role === 'item');
  return {
    observation: observations[index]?.id ?? '',
    at: index,
    asked: askedIn(observations.slice(since + 1, index + 1)),
    offers,
    goods,
    newGoods: goods.filter((line) => !pairs.has(line)),
    products: productsIn(goods, offers),
  };
};

const follow = (observations: readonly Observation[]) => (progress: Progress, step: SettledStep, index: number) => {
  const lines = step.paid.map(toLine).filter((line) => !isAccountedFor(line, progress.live));
  if (lines.length === 0) return progress;
  const pairs = pairUp(lines, progress.live);
  const scene = sceneAt(observations, index, progress.lastListed, lines, pairs);
  const used = new Set(progress.components.map(({ key }) => key));
  const live = lines.map((line): Live => {
    const known = pairs.get(line);
    if (known) return goOn(line, known, scene);
    const key = freshKey(line.key, used);
    used.add(key);
    return { line, component: startComponent(line, key, scene) };
  });
  const paired = new Set(pairs.values());
  const isListed = lines.some(({ entry }) => entry.row.id.startsWith(`${scene.observation}.`));
  return {
    components: update(progress.components, live),
    live: [...live, ...progress.live.filter((known) => !paired.has(known))].slice(0, LIST_LIMIT),
    lastListed: isListed ? index : progress.lastListed,
  };
};

/** Charges before goods when a page floods the list, because an unasked charge is what must not be lost. */
const withinLimit = (components: readonly Draft[]): readonly Draft[] => {
  if (components.length <= LIST_LIMIT) return components;
  const isGoods = ({ role }: Draft) => role === 'item';
  return [...components.filter((one) => !isGoods(one)), ...components.filter(isGoods)].slice(0, LIST_LIMIT);
};

const finish = ({ line, at, ...component }: Draft, shown: readonly ShownPrices[]): Component => ({
  ...component,
  shownBefore: component.advertised ? 'amount' : shownBefore(line, shown.slice(0, at)),
});

/** Follows each thing the shopper pays for from the first bill to the last. */
export const componentsOf = (observations: readonly Observation[], steps: readonly SettledStep[]): Component[] => {
  const start: Progress = { components: [], live: [], lastListed: -1 };
  const { components } = steps.reduce(follow(observations), start);
  const shown = observations.map(shownPrices);
  return withinLimit(components).map((component) => finish(component, shown));
};
