// Decides whether two pieces of page text name the same thing. Shops shorten titles in the bag, add the size
// to them, or put the colour first, and none of that is a different product.
import { THRESHOLDS } from '../thresholds.ts';

const NOISE = new Set(
  'a an the of for with and by in to from your my this order item size colour color shade variant style x साइज़ साइज रंग'.split(
    ' ',
  ),
);
const SPELLINGS: Readonly<Record<string, string>> = {
  small: 's',
  medium: 'm',
  large: 'l',
  womens: 'women',
  woman: 'women',
  mens: 'men',
  man: 'men',
};
/** A cut title has to share at least this many letters in a row before it counts as the same one. */
const CUT_TITLE = 8;
const LETTER_SIZE = /^(?:x{0,4}s|m|x{0,4}l|\dxl)$/;
const NUMBER = /^\d{1,4}$/;
const QUANTITY = /\(\s*\d+\s*\)|\b(?:x|qty:?|quantity:?)\s*\d+\b|\b\d+\s*x(?=\s|$)/g;
const POSSESSIVE = /['\u2019]s\b/g;
const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/** A piece of text taken apart once, since a bag is compared line by line at every step. */
export interface Name {
  readonly words: readonly string[];
  /** The words that say what a thing is, without its size and the small words around it. */
  readonly core: readonly string[];
  /** The same words as `core`, to look one up in. */
  readonly kept: ReadonlySet<string>;
  readonly joined: string;
}

const isCore = (word: string) => !NOISE.has(word) && !LETTER_SIZE.test(word) && !NUMBER.test(word);

export const nameOf = (text: string): Name => {
  const cleaned = text.normalize('NFKC').toLowerCase().replace(POSSESSIVE, '').replace(QUANTITY, ' ');
  const words = (cleaned.match(WORD) ?? []).map((word) =>
    Object.hasOwn(SPELLINGS, word) ? (SPELLINGS[word] ?? word) : word,
  );
  const kept = new Set(words.filter(isCore));
  const core = [...kept];
  return { words, core, kept, joined: core.join('') };
};

const isWithin = (small: readonly string[], large: readonly string[]) => small.every((word) => large.includes(word));
const countShared = (words: readonly string[], { kept }: Name) =>
  words.reduce((count, word) => count + (kept.has(word) ? 1 : 0), 0);

export type Likeness = 'same' | 'close' | 'different';

export const compareNames = (left: Name, right: Name): Likeness => {
  const [small, large] = left.core.length <= right.core.length ? [left, right] : [right, left];
  const shared = countShared(small.core, large);
  // This includes text with no word in it, such as "XL" or an icon, which cannot show that two things differ.
  if (shared === small.core.length) return 'same';
  // Joining the words also covers a cut title ("Block print kur...") and "blockprint" beside "block print".
  const [one, other] = [small.joined, large.joined];
  if (Math.min(one.length, other.length) >= CUT_TITLE && (one.includes(other) || other.includes(one))) return 'same';
  return shared / small.core.length >= THRESHOLDS.closeTitle ? 'close' : 'different';
};

export const sameThing = (left: Name, right: Name) => compareNames(left, right) === 'same';

/** True when one text mentions the other, for a tick box or a click that names what it adds. */
export const mentions = (text: Name, { core }: Name): boolean => core.length > 0 && isWithin(core, text.words);

export interface Described {
  readonly title: string;
  readonly name: Name;
  readonly variant?: string | undefined;
}

const disjoint = (left: readonly string[], right: readonly string[]) =>
  left.length > 0 && right.length > 0 && !left.some((word) => right.includes(word));

const sizesIn = (words: readonly string[], kind: RegExp) => words.filter((word) => kind.test(word));

const describe = ({ name, variant }: Described, other: Described) => {
  const { words, core } = nameOf(variant ?? '');
  // What a shop says about size and colour is often only in the title, so words the other title lacks count.
  const extra = name.words.filter((word) => !other.name.words.includes(word));
  return { said: [...words, ...extra], all: [...words, ...name.words], core };
};

/** Size is compared with size and colour with colour, so "M" against "Madder red" is not a difference. */
export const variantsDiffer = (one: Described, other: Described): boolean => {
  const [left, right] = [describe(one, other), describe(other, one)];
  if ([LETTER_SIZE, NUMBER].some((kind) => disjoint(sizesIn(left.said, kind), sizesIn(right.said, kind)))) return true;
  return !isWithin(left.core, right.all) && !isWithin(right.core, left.all);
};
