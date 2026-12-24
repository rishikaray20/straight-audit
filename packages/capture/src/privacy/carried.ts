// A shop with separate pages forgets the page where the shopper typed, and so does this package. What may
// travel to the next page are keyed digests of the words, never the words. A word there with the same
// digest is hidden. See docs/adr/0007-names-across-pages.md.
import { type Echo, isInPrice, type Piece, readStream, type Stream, streamEchoes } from './echoes.ts';
import { squash } from './fold.ts';
import { formsOf, isDigits, SHORTEST } from './needles.ts';
import { type Key, sipHasher } from './sip-hash.ts';

export interface Carried {
  readonly key: Key;
  /** Grows while the page lives. */
  readonly digests: ReadonlySet<string>;
  /**
   * Given all digests of one source each time it changes. A field that is still being typed in gives other
   * ones a moment later, so what is `typed` replaces what was given before. What is `shown` was already there.
   */
  readonly learn: (source: 'typed' | 'shown', digests: readonly string[]) => void;
}

/**
 * Words of an address or a bill that say nothing about a person. Hiding "Road" or "Total" on every later
 * page would take the evidence away and protect nobody. A full name made of them is still hidden as a whole.
 */
const ORDINARY = new Set(
  'road street lane cross main block sector phase floor flat house home office building tower wing gate near opposite behind beside next plot shop number colony layout nagar district city state town village post india bharat the and for with mrs new old east west north south free gift total subtotal amount price fee fees charge charges tax gst delivery shipping discount coupon offer sale bag cart order item items pay payment card cash upi wallet bank cover care save continue checkout'.split(
    ' ',
  ),
);

/** Longer than any word a person types, and as long as three of them together. */
const LONGEST = 40;
/** A name can be split by a tag for its first letter, and a number by its spaces. */
const MOST_JOINED = 3;

const wordsOf = (value: string): string[] =>
  (/^([^@\s]+)@/.exec(value)?.[1] ?? value)
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .map(squash)
    .filter((word) => !ORDINARY.has(word));

const digester = (key: Key): ((word: string) => string) => {
  const hash = sipHasher(key);
  const encoder = new TextEncoder();
  const known = new Map<string, string>();
  return (word) => {
    const before = known.get(word);
    if (before !== undefined) return before;
    if (known.size >= MOST_KNOWN) known.clear();
    const digest = hash(encoder.encode(word));
    known.set(word, digest);
    return digest;
  };
};
/** A page that writes new words for hours must not fill the memory. */
const MOST_KNOWN = 50_000;

const digesters = new WeakMap<Carried, (word: string) => string>();
const digesterOf = (carried: Carried) => {
  const digest = digesters.get(carried) ?? digester(carried.key);
  digesters.set(carried, digest);
  return digest;
};

/** The words and numbers of these values, each as a digest. */
export const digestsOf = (values: Iterable<string>, carried: Carried): string[] => {
  const forms = [...values].flatMap((value) =>
    isDigits(squash(value)) ? formsOf(value) : [...formsOf(value), ...wordsOf(value)],
  );
  const wanted = forms.filter((form) => form.length >= SHORTEST && form.length <= LONGEST);
  return [...new Set(wanted)].map(digesterOf(carried));
};

/** Where the stream has words, or two or three words together, that were typed on an earlier page. */
const findCarried = ({ text, edges }: Stream<Piece>, carried: Carried): [start: number, length: number][] => {
  const digest = digesterOf(carried);
  const places = [...edges];
  return places.flatMap((start, index) =>
    places
      .slice(index + 1, index + 1 + MOST_JOINED)
      .map((end): [number, number] => [start, end - start])
      .filter(([, length]) => length >= SHORTEST && length <= LONGEST)
      .filter(([, length]) => carried.digests.has(digest(text.slice(start, start + length)))),
  );
};

export const carriedEchoes = <T extends Piece>(pieces: readonly T[], carried: Carried | undefined): Echo<T>[] => {
  if (!carried || carried.digests.size === 0) return [];
  const stream = readStream(pieces);
  return findCarried(stream, carried)
    .flatMap(([start, length]) => streamEchoes(stream, start, length))
    .filter((echo) => !isInPrice(echo));
};
