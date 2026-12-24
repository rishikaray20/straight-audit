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

/** Words that make less of a thing than its name says, or something that goes with it: "quilt cover", "frame only". */
const LESS = new Set(
  (
    'cover case sleeve lid strap refill sample tester trial spare replacement replica copy used refurbished empty only without ' +
    'khol namoona bina sirf kewal keval khali कवर खोल नमूना सैंपल बिना सिर्फ सिर्फ़ केवल खाली'
  ).split(' '),
);
const COMES_WITH = /^(?:with|and|plus|free|includes?|including|saath|aur|muft|और|साथ|मुफ्त|मुफ़्त)$/;

/** Whether a longer title names less than the shorter one it holds. A thing that comes with a cover is still the thing. */
export const isLessOf = (line: Name, whole: Described): boolean => {
  const known = new Set([...whole.name.words, ...nameOf(whole.variant ?? '').words]);
  return line.words.some(
    (word, at) =>
      LESS.has(word) &&
      !known.has(word) &&
      !line.words.slice(Math.max(0, at - 2), at).some((one) => COMES_WITH.test(one)),
  );
};

/** "Indigo / M" and "Sand, 38" have two parts. "1/2 m" and "1,000 ml" have one. */
const BETWEEN = /\s*(?:[|·]|(?<!\d)[,/]|[,/](?!\d))\s*|\s+-\s+/;
/** Numbers whole, "2XL" whole, and everything else word by word. */
const TOKEN = /\d?x{1,4}[sl](?!\p{L})|\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu;
const RANGE = /(\d)\s*(?:to|se|से|[-\u2013])\s*(?=\d)/g;
const IS_NUMBER = /^\d+(?:\.\d+)?$/;

/** One thing said about a variant, such as its colour or its length. */
interface Part {
  /** The part with its numbers left out: "4 to 5 years" and "6-7 years" are the same frame. */
  readonly frame: string;
  readonly numbers: string;
  readonly letters: string | undefined;
}

/** How many there are is not a size, so "x 2" is taken out before the numbers are looked at. */
const tokensOf = (text: string): string[] =>
  (text.normalize('NFKC').toLowerCase().replace(QUANTITY, ' ').replace(RANGE, '$1 ').match(TOKEN) ?? [])
    .map((word) => (Object.hasOwn(SPELLINGS, word) ? (SPELLINGS[word] ?? word) : word))
    .filter((word) => !NOISE.has(word));

const toPart = (tokens: readonly string[]): Part => ({
  frame: tokens.map((word) => (IS_NUMBER.test(word) ? '#' : word)).join(' '),
  numbers: tokens.filter((word) => IS_NUMBER.test(word)).join(' '),
  // The "m" of "6.3 m" is a length and not a size.
  letters: tokens.find((word, at) => LETTER_SIZE.test(word) && !IS_NUMBER.test(tokens[at - 1] ?? '')),
});

export const partsOf = (variant = ''): string[] => variant.split(BETWEEN).filter((part) => part.trim() !== '');

/** Two answers to one question: two sizes in letters, or the same words around other numbers. */
const isOtherSize = (one: Part, other: Part): boolean => {
  if (one.letters !== undefined && other.letters !== undefined) return one.letters !== other.letters;
  return one.numbers !== '' && one.frame === other.frame && one.numbers !== other.numbers;
};

/** Grey and gray are one colour. */
const isNearly = (one: string, other: string): boolean =>
  one.length > 3 && one.length === other.length && [...one].filter((letter, at) => letter !== other[at]).length < 2;

/** What one says that the other does not. A size is often only in the title: "Kurta, 38" or "Linen shirt (Sand, 38)". */
const unmatched = (one: Described, other: Described): { readonly parts: Part[]; readonly inTitle: Part[] } => {
  const title = tokensOf(other.title);
  const said = new Set([...title, ...tokensOf(other.variant ?? '')]);
  const isNew = (token: string) => !said.has(token);
  return {
    parts: partsOf(one.variant)
      .map(tokensOf)
      .filter((tokens) => tokens.some(isNew))
      .map(toPart),
    inTitle: one.title
      .split(/[()[\]]/)
      .flatMap(partsOf)
      .map((text) => tokensOf(text).filter((token) => !title.includes(token)))
      .filter((tokens) => tokens.some(isNew))
      .map(toPart),
  };
};

const isWord = ({ letters, numbers }: Part) => letters === undefined && numbers === '';

/**
 * True when the two answer one question differently: size against size, and colour against colour when it is
 * the only thing that does not agree. A line of the bag also says other things, such as where it was made, and
 * those say nothing about a colour. So "M" against "Madder red" is not a difference.
 */
export const variantsDiffer = (one: Described, other: Described): boolean => {
  const [left, right] = [unmatched(one, other), unmatched(other, one)];
  const all = [...right.parts, ...right.inTitle];
  if ([...left.parts, ...left.inTitle].some((part) => all.some((against) => isOtherSize(part, against)))) return true;
  const [mine, yours] = [left.parts[0], right.parts[0]];
  const isLone = left.parts.length === 1 && right.parts.length === 1;
  const isAligned = partsOf(one.variant).length === partsOf(other.variant).length;
  return (
    !!mine && !!yours && isLone && isAligned && isWord(mine) && isWord(yours) && !isNearly(mine.frame, yours.frame)
  );
};
