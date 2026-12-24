// Puts a name to each price. Pages have no markers for this, so it goes by nearness: the smallest
// element that holds the price and some words is the line, and the words nearest to it are its name.
import { closest, encloses, matches, parentOf, tagOf, textContentOf } from '../page/dom.ts';
import { clean } from '../page/text.ts';
import { hasRun, type Scene } from '../page/walk.ts';
import { kindOfWords } from './kinds.ts';
import { isRunSeen, type Reading } from './reading.ts';
import type { Token, Unit } from './units.ts';
import { couldName, isAboutTax, isAside, isBillWord, isDetail, isNote, isProse } from './words.ts';

/** One or more prices that share a name: a price and its struck-out list price, or one each and the sum. */
export interface Entry {
  readonly label: string;
  /** Prices asked for, in page order. */
  readonly prices: readonly Unit[];
  /** Prices crossed out. */
  readonly struck: readonly Unit[];
  /** The line: the smallest element with the price and its name. */
  readonly box: Element;
  /** The largest element around it with no other price in it, such as a product card. */
  readonly card: Element;
  /** False when the line holds other prices too, as in a flat list. */
  readonly alone: boolean;
  readonly scene: Scene;
  /** Every word in the card, for quantities and sizes. */
  readonly words: readonly Token[];
}

type Cluster = readonly Token[];
const REACH = 14;
const LEVELS = 8;

const unitOf = (token: Token | undefined) => token?.unit;

/** Words that could name something: not a note, not a button, and there to be seen. */
const isReal = (reading: Reading, token: Token): boolean => {
  if (token.unit) return false;
  token.real ??= couldName(token.text) && isRunSeen(reading, token.run);
  return token.real;
};

/** Prices with nothing but notes between them, close together, belong to one line. */
const readClusters = (reading: Reading, tokens: readonly Token[]): Cluster[] => {
  const clusters: Token[][] = [];
  let since: Token[] = [];
  for (const token of tokens) {
    if (!token.unit) {
      since.push(token);
      continue;
    }
    const open = clusters.at(-1);
    const previous = open?.at(-1);
    const apart = (words: Token) => isReal(reading, words) || startsSentence(words, token);
    const joins = previous && since.length <= 4 && isNear(previous, token) && !since.some(apart);
    if (open && joins) open.push(token);
    else clusters.push([token]);
    since = [];
  }
  return clusters;
};

/** "Add items worth ₹201 more": a price in the same line as these words belongs to them alone. */
const startsSentence = ({ run, text }: Token, price: Token): boolean =>
  run.block === price.run.block && !isNote(clean(text));

const isNear = (left: Token, right: Token): boolean => {
  let box: Element | null = unitOf(left)?.element ?? null;
  for (let up = 0; box && up < 4; up += 1) {
    if (hasRun(box, right.run)) return true;
    box = parentOf(box);
  }
  return false;
};

/** The words on each side, up to the next price or the edge of the document, nearest first. */
const sidesOf = (tokens: readonly Token[], cluster: Cluster) => {
  const first = cluster[0]?.at ?? 0;
  const last = cluster.at(-1)?.at ?? 0;
  const scene = cluster[0]?.run.scene;
  const take = (slice: readonly Token[]) => {
    const stop = slice.findIndex((token) => token.unit || token.run.scene !== scene);
    return stop < 0 ? slice : slice.slice(0, stop);
  };
  return {
    before: take(tokens.slice(Math.max(0, first - REACH), first).reverse()),
    after: take(tokens.slice(last + 1, last + 1 + REACH)),
  };
};
type Sides = ReturnType<typeof sidesOf>;

/** How many of these are inside. What an element holds lies together in reading order, so they come first. */
const countIn = (box: Element, side: readonly Token[], known = 0): number => {
  let count = known;
  for (let next = side[count]; next && hasRun(box, next.run); next = side[count]) count += 1;
  return count;
};

const within = (box: Element, side: readonly Token[]) => side.slice(0, countIn(box, side));

/** In "₹49 Delivery  ₹29 Platform fee" the names come second. The first thing in the box tells. */
const namesComeFirst = (reading: Reading, tokens: readonly Token[], box: Element, cluster: Cluster): boolean => {
  let isFirstPrice = true;
  let sawWords = false;
  for (let at = (cluster[0]?.at ?? 0) - 1; at >= 0; at -= 1) {
    const token = tokens[at];
    if (!token || !hasRun(box, token.run)) break;
    if (token.unit) sawWords = false;
    if (token.unit) isFirstPrice = false;
    else if (!sawWords) sawWords = isReal(reading, token);
  }
  return isFirstPrice || sawWords;
};

/** The part of the box that the node is in. A piece of text directly in the box counts as the box. */
const childOf = (box: Element, node: Node): Element => {
  let child = box;
  for (let up = parentOf(node); up && up !== box; up = parentOf(up)) child = up;
  return child;
};

const inOrder = (side: readonly Token[]) => side.toSorted((left, right) => left.at - right.at);
const join = (tokens: readonly Token[]) =>
  clean(
    tokens
      .map(({ text }) => text)
      .join(' ')
      .replace(/[\s:=(\u2212\u2013-]+$/, ''),
  );

/**
 * Words in the same sentence as the price win. Else the nearest part of the line that is not a detail.
 * Whether a word can be seen is asked last and of as few as possible, because that is the slow question.
 */
const nameFrom = (reading: Reading, box: Element, side: readonly Token[], line: Element): string => {
  const sameLine = side.filter(({ run }) => run.block === line);
  if (sameLine.some((token) => isReal(reading, token))) return join(seenOf(reading, inOrder(sameLine)));
  const isNaming = (token: Token) => !isDetail(clean(token.text)) && isReal(reading, token);
  const closestTo = side.find(isNaming) ?? side.find((token) => isReal(reading, token));
  if (!closestTo) return '';
  const nearest = headIn(box, side, closestTo, isNaming);
  const part = childOf(box, nearest.run.node);
  const inPart = side.filter((token) => hasRun(part, token.run) && isNaming(token));
  const leadLine = (inPart.at(-1) ?? nearest).run.block;
  const words = seenOf(reading, inOrder(side.filter(({ run }) => run.block === leadLine)));
  const tax = inOrder(side.filter((token) => isAboutTax(token.text) && !words.includes(token)));
  return join([...words, ...tax]);
};

const HEAD = 'h1, h2, h3, h4, h5, h6, a, strong, b';

/** A thing in the bag has a name set as a heading or a link, and its colour or weight stands between it and the price. */
const headIn = (box: Element, side: readonly Token[], nearest: Token, isNaming: (token: Token) => boolean): Token => {
  const isHead = ({ run }: Token) => {
    const head = closest(run.parent, HEAD);
    return head !== null && head !== box && encloses(box, head);
  };
  if (isBillWord(nearest.text) || isHead(nearest)) return nearest;
  return side.find((token) => isHead(token) && isNaming(token)) ?? nearest;
};

const seenOf = (reading: Reading, tokens: readonly Token[]) => tokens.filter(({ run }) => isRunSeen(reading, run));

export const isWholePage = (element: Element) => /^(?:body|html|main)$/.test(tagOf(element));

interface Named {
  readonly box: Element;
  readonly label: string;
}

/** What a box around the price has to name it by, or null when it holds no words yet. */
const nameIn = (
  reading: Reading,
  tokens: readonly Token[],
  box: Element,
  cluster: Cluster,
  { before, after }: Sides,
) => {
  const hasWords = (side: readonly Token[]) => side.some((token) => isReal(reading, token));
  const useBefore = hasWords(before) && (namesComeFirst(reading, tokens, box, cluster) || !hasWords(after));
  if (!useBefore && !hasWords(after)) return null;
  const line = cluster.at(useBefore ? 0 : -1)?.run.block ?? box;
  return nameFrom(reading, box, useBefore ? before : after, line);
};

/** Climbs from the price until there are words to name it by. */
const nameCluster = (reading: Reading, tokens: readonly Token[], cluster: Cluster, sides: Sides): Named | null => {
  const last = cluster.at(-1)?.unit?.element;
  let box = cluster[0]?.unit?.element ?? null;
  while (box && last && !encloses(box, last)) box = parentOf(box);
  const start = box;
  let before = 0;
  let after = 0;
  for (let up = 0; box && up < LEVELS && !isWholePage(box); up += 1) {
    before = countIn(box, sides.before, before);
    after = countIn(box, sides.after, after);
    const inside = { before: sides.before.slice(0, before), after: sides.after.slice(0, after) };
    const label = nameIn(reading, tokens, box, cluster, inside);
    if (label !== null) return { box, label };
    box = parentOf(box);
  }
  return start && { box: start, label: '' };
};

const STRUCK = new Set(['del', 's', 'strike']);

const isStruck = ({ look }: Reading, element: Element, box: Element): boolean => {
  for (let up: Element | null = element; up; up = parentOf(up)) {
    if (STRUCK.has(tagOf(up)) || look.styleOf(up).textDecorationLine.includes('line-through')) return true;
    if (up === box) return false;
  }
  return false;
};

/** True when the price is only mentioned: in a sentence, or as the limit of an offer. */
const isMentioned = (cluster: Cluster, { before, after }: Sides): boolean => {
  const lineOf = (token: Token | undefined) => token?.run.block;
  const first = cluster[0];
  const last = cluster.at(-1);
  const inLine = [
    lineOf(before[0]) === lineOf(first) ? (before[0]?.text ?? '') : '',
    lineOf(after[0]) === lineOf(last) ? (after[0]?.text ?? '') : '',
  ] as const;
  const inRun = [
    before[0]?.run === first?.run ? (before[0]?.text ?? '') : '',
    after[0]?.run === last?.run ? (after[0]?.text ?? '') : '',
  ] as const;
  return isAside(...inLine) || isProse(...inRun);
};

const PRESSED = 'button, [role="button"], label, [role="radio"], [role="checkbox"]';

/**
 * "Pay ₹1,327" repeats the total, so it is kept with the button and not as another line of the bill.
 * A box to tick often says its price in a sentence, "Donate ₹10 to plant a tree", and that one counts.
 */
const isLeftOut = (cluster: Cluster, sides: Sides): boolean => {
  const element = cluster[0]?.run.parent;
  const pressed = element ? closest(element, PRESSED) : null;
  if (!pressed) return isMentioned(cluster, sides);
  return matches(pressed, 'button, [role="button"]') && kindOfWords(textContentOf(pressed) ?? '') !== 'other';
};

const cardOf = (box: Element, neighbours: readonly (Token | undefined)[]): Element => {
  let card = box;
  for (let up = 0; up < LEVELS; up += 1) {
    const parent = parentOf(card);
    if (!parent || isWholePage(parent)) break;
    if (neighbours.some((token) => token && hasRun(parent, token.run))) break;
    card = parent;
  }
  return card;
};

/** Labels in one column and prices in the next: each price takes the words at its own height. */
const pairByHeight = ({ look }: Reading, units: readonly Unit[], side: readonly Token[]): Token[] | null => {
  const heightOf = (element: Element, scene: Scene) => look.rectOf(element, scene);
  const paired = units.map(({ element, run }) => {
    const { y, h } = heightOf(element, run.scene);
    return side.find((token) => {
      const other = heightOf(token.run.parent, token.run.scene);
      return Math.abs(other.y + other.h / 2 - (y + h / 2)) < Math.min(h, other.h) / 2;
    });
  });
  const found = paired.filter((token) => token !== undefined);
  return new Set(found).size === units.length ? found : null;
};

export const readEntries = (reading: Reading, tokens: readonly Token[]): Entry[] => {
  const clusters = readClusters(reading, tokens);
  return clusters.flatMap((cluster, index) => {
    const sides = sidesOf(tokens, cluster);
    if (isLeftOut(cluster, sides)) return [];
    const named = nameCluster(reading, tokens, cluster, sides);
    if (!named) return [];
    const neighbours = [clusters[index - 1]?.at(-1), clusters[index + 1]?.[0]];
    return entriesFrom(reading, cluster, named, sides, neighbours);
  });
};

const entriesFrom = (
  reading: Reading,
  cluster: Cluster,
  { box, label }: Named,
  sides: Sides,
  neighbours: readonly (Token | undefined)[],
): Entry[] => {
  const units = cluster.map(unitOf).filter((unit) => unit !== undefined);
  const struck = units.filter((unit) => isStruck(reading, unit.element, box));
  const prices = units.filter((unit) => !struck.includes(unit));
  const card = cardOf(box, neighbours);
  const [first] = units;
  if (!first) return [];
  const alone = !neighbours.some((token) => token && hasRun(box, token.run));
  const words = [...inOrder(within(card, sides.before)), ...within(card, sides.after)];
  const entry = { label, prices, struck, box, card, alone, scene: first.run.scene, words };
  const pairs = prices.length > 1 ? pairByHeight(reading, prices, sides.before) : null;
  if (!pairs) return [entry];
  return prices.map((unit, index) => ({
    ...entry,
    label: clean(pairs[index]?.text ?? label),
    prices: [unit],
    struck: [],
    alone: false,
  }));
};
