import type { Paise } from '../contract/index.ts';

/** A price inside a run of text. `start` and `end` count from the start of that text. */
export interface FoundPrice {
  readonly amount: Paise;
  /** True when the text shows it as money taken away, as in "-\u20b9100". */
  readonly minus: boolean;
  readonly start: number;
  readonly end: number;
}

/** One thousand crore rupees. Nothing in a shop costs more, and sums of a whole page stay exact below it. */
export const AMOUNT_LIMIT = 1_000_000_000_000;

const GAP = String.raw`[\s\u200b-\u200f\u202a-\u202e\u2060-\u2069]*`;
const DASH = String.raw`[-\u2212\u2013]`;
/** Digits with Indian or western commas, or none. Any other grouping is not read, because it could mean two things. */
const NUMBER = String.raw`(?<whole>\d{1,3}(?:,\d{2,3})*,\d{3}|\d+)(?:\.(?<part>\d+))?(?!\d|[.,]\d)`;
const SCALE = String.raw`(?:${GAP}(?<scale>lakhs?|lacs?|crores?|cr|thousand|hazaa?r|लाख|करो(?:ड\u093c?|\u095c)|ह(?:ज\u093c?|\u095b)ार)(?![\p{L}\p{M}])|(?<short>[lk])(?![\p{L}\p{M}\p{N}]))?`;
const NAMES = 'rs|inr|rupees?|rupaye|rupaiya|रुपये|रुपए|रु|रू';
/** "Re" is an ordinary word, so it only counts in front of a single rupee. */
const BEFORE = String.raw`(?:[\u20b9\u20a8]|(?<![\p{L}\p{M}\p{N}])(?:${NAMES}|re(?=\.?\s*1(?![\d,])))(?![\p{L}\p{M}]))[.:]{0,2}`;
const AFTER = String.raw`(?:/[-=](?!\d)|(?:[\u20b9\u20a8]|(?:${NAMES})(?![\p{L}\p{M}]))(?!\.?${GAP}\d))`;

const MARK_FIRST = new RegExp(
  `${BEFORE}(?:${GAP}(?<dash>${DASH}))?${GAP}${NUMBER}${SCALE}(?!${GAP}%)(?:${GAP}/[-=](?!\\d))?`,
  'giu',
);
const MARK_LAST = new RegExp(`(?<!\\d|\\d[.,])${NUMBER}${SCALE}${GAP}${AFTER}`, 'giu');
const ONLY_SCALED = new RegExp(`^${GAP}${NUMBER}${SCALE}${GAP}$`, 'iu');

/** How many places a word moves the point. */
const placesOf = (word: string): number => {
  if (/^(?:l$|la|लाख)/i.test(word)) return 5;
  return /^(?:cr|करो)/i.test(word) ? 7 : 3;
};

/** Every Indian script keeps its ten digits at the same place in a block of 128 characters. */
const INDIC_ZERO = 0x66;
const toAscii = (text: string) =>
  text.replace(/[\u0966-\u0d6f]/g, (char) =>
    /\p{Nd}/u.test(char) ? String((char.charCodeAt(0) & 0x7f) - INDIC_ZERO) : char,
  );

type Groups = Readonly<Record<string, string | undefined>>;

/** "\u20b91,299L" is a price beside a size, not 1,299 lakh. Short forms are only read after short numbers. */
const scaleOf = ({ whole = '', scale, short }: Groups): string | undefined => {
  if (scale || !short) return scale;
  return whole.length <= (/l/i.test(short) ? 2 : 3) ? short : undefined;
};

/** Moves the point by adding zeros to the digits, so no fraction is ever computed. */
const toPaise = (groups: Groups): Paise | null => {
  const { whole = '', part = '' } = groups;
  const word = scaleOf(groups);
  const places = 2 + (word ? placesOf(word) : 0);
  if (/[1-9]/.test(part.slice(places))) return null;
  const digits = `${whole.replaceAll(',', '')}${part.slice(0, places).padEnd(places, '0')}`.replace(/^0+(?=\d)/, '');
  if (digits.length > String(AMOUNT_LIMIT).length) return null;
  const amount = Number(digits);
  return amount <= AMOUNT_LIMIT ? (amount as Paise) : null;
};

/** Far enough back to see a dash and what it follows. */
const LOOK_BACK = 12;
const DASH_BEFORE = new RegExp(`${DASH}(?<gap>${GAP})$`, 'u');

/** A dash is a minus at the start, after a colon, or when it touches the price. Between two prices it is a range. */
const isTakenAway = (text: string, start: number): boolean => {
  const before = text.slice(Math.max(0, start - LOOK_BACK), start);
  const dash = DASH_BEFORE.exec(before);
  if (!dash) return false;
  const lead = before.slice(0, dash.index).trimEnd();
  if (/[\d/]$/.test(lead)) return false;
  return lead === '' || /[:(]$/.test(lead) || dash.groups?.gap === '';
};

const read = (text: string, pattern: RegExp): FoundPrice[] =>
  [...text.matchAll(pattern)].flatMap((match) => {
    const groups = match.groups ?? {};
    const amount = toPaise(groups);
    if (amount === null) return [];
    const minus = groups.dash !== undefined || isTakenAway(text, match.index);
    return [{ amount, minus, start: match.index, end: match.index + match[0].length }];
  });

/** Finds every price in a run of text, in order. A number without a currency mark is not a price. */
export const findPrices = (text: string): FoundPrice[] => {
  const plain = toAscii(text);
  const all = [...read(plain, MARK_FIRST), ...read(plain, MARK_LAST)].sort((left, right) => left.start - right.start);
  let free = 0;
  return all.filter(({ start, end }) => {
    const isApart = start >= free;
    if (isApart) free = end;
    return isApart;
  });
};

/** "1.2 lakh" on its own can only be an amount. "1.2 lakh sold" is not one. */
const readScaled = (text: string): Paise | null => {
  const groups = ONLY_SCALED.exec(toAscii(text))?.groups;
  return groups?.scale ? toPaise(groups) : null;
};

/** Reads the first amount in a piece of text, or null when there is none. Always positive or zero. */
export const parsePrice = (text: string): Paise | null => findPrices(text)[0]?.amount ?? readScaled(text);
