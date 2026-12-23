// Every price a shopper can see, with its words, the bill it belongs to, and how loudly it is set.
import { LIST_LIMIT, type Origin, type PriceRow, type Rect } from '@straight-audit/core';
import { clean, cut } from '../page/text.ts';
import type { Entry } from './entries.ts';
import type { Facts } from './facts.ts';
import { overlayOf } from './overlays.ts';
import type { MainPrice } from './product.ts';
import { quantityOf, withoutQuantity } from './quantity.ts';
import { titleOf } from './titles.ts';
import type { Unit } from './units.ts';
import { isBillWord, isSubtotal, isTotal } from './words.ts';

/** A price ready to be written down, before it has a number. */
interface Draft {
  readonly unit: Unit;
  readonly entry: Entry;
  readonly region: PriceRow['region'];
  readonly group: string;
  readonly struck: boolean;
  readonly quantity: number | undefined;
}

/** When a line shows one price and the sum for all, only the sum is part of the bill. */
export const splitUnitPrice = (prices: readonly Unit[], quantity: number | undefined): { each?: Unit; line?: Unit } => {
  const [first, second] = prices;
  if (first && second && quantity !== undefined && first.amount * quantity === second.amount && quantity > 1)
    return { each: first, line: second };
  return first ? { line: first } : {};
};

const regionOf = (facts: Facts, entry: Entry, main: MainPrice | null): PriceRow['region'] => {
  const overlay = overlayOf(facts.overlays(), entry.box);
  if (overlay && !overlay.isStep) return 'dialog';
  if (facts.isBagLine(entry)) return 'cart-line';
  if (facts.choiceOf(entry)) return 'option';
  if (facts.bills().groupOf.has(entry)) return 'summary';
  if (main?.entry === entry) return 'product';
  return isBillWord(entry.label) ? 'summary' : 'other';
};

const draftEntry = (facts: Facts, entry: Entry, main: MainPrice | null, loose: () => string): Draft[] => {
  const region = regionOf(facts, entry, main);
  const isLine = region === 'cart-line' || region === 'summary';
  const quantity =
    isLine && !isBillWord(entry.label) ? quantityOf(entry.words, facts.quantityFields(entry)) : undefined;
  const { each } = splitUnitPrice(entry.prices, quantity);
  const group = facts.bills().groupOf.get(entry) ?? loose();
  const common = { entry, region, group, quantity };
  const isIdle = (unit: Unit) => unit.free && region === 'other' && !isBillWord(entry.label);
  return [
    ...entry.struck.map((unit) => ({ ...common, unit, struck: true })),
    ...entry.prices
      .filter((unit) => unit !== each && !isIdle(unit))
      .map((unit) => ({ ...common, unit, struck: false })),
  ].sort((left, right) => left.unit.run.index - right.unit.run.index);
};

const middle = (values: readonly number[]): number =>
  values.toSorted((a, b) => a - b)[Math.floor((values.length - 1) / 2)] ?? 0;

const LOUD = 1.12;
const SHOUTING = 1.5;
const BOLD = 600;

interface Voice {
  readonly size: number;
  readonly weight: number;
}
const voiceOf = ({ reading }: Facts, { unit }: Draft): Voice => {
  const { fontSize, fontWeight } = reading.look.styleOf(unit.element);
  return { size: Number.parseFloat(fontSize) || 0, weight: Number(fontWeight) || 400 };
};

const loudness = (own: Voice, around: Voice): number => {
  const bigger = own.size >= around.size * SHOUTING ? 2 : Number(own.size >= around.size * LOUD);
  return bigger + Number(own.weight >= BOLD && around.weight < BOLD);
};

/** How far each price stands out from the others in its bill: bigger, much bigger, bolder. */
const emphasisIn = (facts: Facts, drafts: readonly Draft[]): ReadonlyMap<Draft, number> => {
  const groups = Map.groupBy(
    drafts.filter(({ region }) => region !== 'other'),
    ({ group }) => group,
  );
  const emphasis = new Map<Draft, number>();
  for (const members of groups.values()) {
    const voices = members.map((member) => voiceOf(facts, member));
    const usual = { size: middle(voices.map(({ size }) => size)), weight: middle(voices.map(({ weight }) => weight)) };
    for (const [index, member] of members.entries()) emphasis.set(member, loudness(voices[index] ?? usual, usual));
  }
  return emphasis;
};

const union = (left: Rect, right: Rect): Rect => {
  const x = Math.min(left.x, right.x);
  const y = Math.min(left.y, right.y);
  return {
    x,
    y,
    w: Math.max(left.x + left.w, right.x + right.w) - x,
    h: Math.max(left.y + left.h, right.y + right.h) - y,
  };
};

const sameOrigin = (left: Origin, right: Origin) => JSON.stringify(left) === JSON.stringify(right);

/** A total came with the page even when a script keeps its figure up to date, so the line is asked, not the digits. */
const sourceOf = ({ reading }: Facts, { unit, entry }: Draft): { origin: Origin; element: Element } => {
  const line = entry.alone ? entry.box : unit.element;
  if (isTotal(entry.label) || isSubtotal(entry.label)) return { origin: reading.originOf(line, entry), element: line };
  const origin = reading.originOf(unit.run.node, entry);
  if (origin.from !== 'script') return { origin, element: line };
  return { origin, element: sameOrigin(origin, reading.originOf(line, entry)) ? line : unit.element };
};

const rectOf = ({ reading: { look } }: Facts, { unit, entry }: Draft): Rect => {
  if (entry.alone) return look.rectOf(entry.box, entry.scene);
  const price = look.rectOf(unit.element, entry.scene);
  const beside = entry.words.findLast(
    ({ run, text }) => run.index < unit.run.index && entry.label.includes(clean(text)),
  );
  return beside ? union(look.rectOf(beside.run.parent, entry.scene), price) : price;
};

/** When there are too many prices to keep, the ones in product cards go first. */
const keepMost = (drafts: readonly Draft[]): readonly Draft[] => {
  if (drafts.length <= LIST_LIMIT) return drafts;
  const wanted = drafts.filter(({ region }) => region !== 'other').slice(0, LIST_LIMIT);
  const rest = drafts.filter(({ region }) => region === 'other').slice(0, LIST_LIMIT - wanted.length);
  const kept = new Set([...wanted, ...rest]);
  return drafts.filter((draft) => kept.has(draft));
};

/** The name of a line: the thing in the bag, the words of the box to tick, or the words beside the price. */
const labelOf = (facts: Facts, { entry, region, unit }: Draft, main: MainPrice | null): string => {
  if (region === 'cart-line') return titleOf(facts, entry);
  if (region === 'product') return main?.title || entry.label;
  const choice = facts.choiceOf(entry);
  if (!choice?.name.includes(clean(unit.shown))) return entry.label;
  return clean(choice.name.replace(clean(unit.shown), ' ').replace(/(^|\s)[+@]\s/g, ' ')) || entry.label;
};

export const readRows = (facts: Facts, main: MainPrice | null): PriceRow[] => {
  let outside = 0;
  const loose = () => {
    outside += 1;
    return `price-${outside}`;
  };
  const drafts = keepMost(facts.entries().flatMap((entry) => draftEntry(facts, entry, main, loose)));
  const emphasis = emphasisIn(facts, drafts);
  return drafts.map((draft, index) => {
    const { unit, region, group, struck, quantity } = draft;
    const id = `${facts.reading.id}.r${index + 1}`;
    const { origin, element } = sourceOf(facts, draft);
    facts.reading.keep(id, element);
    return {
      id,
      label: cut(withoutQuantity(labelOf(facts, draft, main)), 200),
      shown: cut(clean(unit.shown), 60),
      amount: unit.amount,
      minus: unit.minus,
      ...(unit.free && { free: true }),
      struck,
      region,
      group,
      emphasis: emphasis.get(draft) ?? 0,
      ...(quantity !== undefined && { quantity }),
      rect: rectOf(facts, draft),
      origin,
    };
  });
};
