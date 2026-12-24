// Finds the places where text shows something about the shopper: what was typed in this page, and
// shapes that are personal wherever they come from, because the page before this one is already gone.
import { isWordCharacter, type Needle } from './needles.ts';

export interface Piece {
  readonly text: string;
}

/** Part of a piece of text, by position. */
export interface Echo<T extends Piece = Piece> {
  readonly piece: T;
  readonly start: number;
  readonly end: number;
}

/** All the text with only letters and digits left, so spaces, dashes and tags do not hide a match. */
interface Stream<T extends Piece> {
  readonly text: string;
  /** For each character of `text`: the piece it is from, and where it stands there. */
  readonly from: readonly T[];
  readonly at: readonly number[];
  /** Positions in `text` where a word starts or a piece ends. */
  readonly edges: ReadonlySet<number>;
}

const readStream = <T extends Piece>(pieces: readonly T[]): Stream<T> => {
  const stream = { text: '', from: [] as T[], at: [] as number[], edges: new Set<number>() };
  for (const piece of pieces) {
    let inWord = false;
    let place = 0;
    for (const character of piece.text) {
      const keep = isWordCharacter(character);
      if (keep !== inWord) stream.edges.add(stream.text.length);
      if (keep) addCharacter(stream, piece, character, place);
      inWord = keep;
      place += character.length;
    }
    stream.edges.add(stream.text.length);
  }
  return stream;
};

const addCharacter = <T extends Piece>(
  stream: { text: string; from: T[]; at: number[] },
  piece: T,
  character: string,
  place: number,
): void => {
  // Some letters grow when put in lower case, which would move every position after them.
  stream.text += character.toLowerCase().slice(0, character.length);
  for (let unit = 0; unit < character.length; unit += 1) {
    stream.from.push(piece);
    stream.at.push(place + unit);
  }
};

const findNeedle = <T extends Piece>({ text, edges }: Stream<T>, needle: Needle): number[] => {
  const { length } = needle.text;
  const hits: number[] = [];
  let at = text.indexOf(needle.text);
  while (at >= 0) {
    const isHit = !needle.wholeWord || (edges.has(at) && edges.has(at + length));
    if (isHit) hits.push(at);
    at = text.indexOf(needle.text, at + (isHit ? length : 1));
  }
  return hits;
};

/** Where a match stands in the pieces it runs through. */
const echoesAt = <T extends Piece>({ from, at }: Stream<T>, start: number, length: number): Echo<T>[] => {
  const echoes: { piece: T; start: number; end: number }[] = [];
  for (let index = start; index < start + length; index += 1) {
    const piece = from[index];
    const place = at[index] ?? 0;
    const open = echoes.at(-1);
    if (open && open.piece === piece) open.end = place + 1;
    else if (piece) echoes.push({ piece, start: place, end: place + 1 });
  }
  return echoes;
};

const PRICE_BEFORE = /(?:\u20b9|\brs\.?|\binr)\s*[\d,.]*$/i;
const PRICE_DIGITS = 7;
/** A typed card code of 411 must not hide a price of 411. */
const isInPrice = ({ piece, start, end }: Echo) =>
  end - start < PRICE_DIGITS && PRICE_BEFORE.test(piece.text.slice(0, start));

export const typedEchoes = <T extends Piece>(pieces: readonly T[], needles: readonly Needle[]): Echo<T>[] => {
  if (needles.length === 0) return [];
  const stream = readStream(pieces);
  return needles
    .flatMap((needle) => findNeedle(stream, needle).flatMap((at) => echoesAt(stream, at, needle.text.length)))
    .filter((echo) => !isInPrice(echo));
};

const SHAPES: readonly RegExp[] = [
  // An email address or a UPI id, also when part of it is starred out.
  /[^\s@<>(),;:]{1,64}@[a-z0-9*\u2022-]+(?:\.[a-z0-9*-]+)*/gi,
  // An Indian mobile number, with or without a country code, spaces or dashes.
  /(?:\+?91[\s-]?|\b0)?(?<!\d)[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
  // A card or an identity number, in groups of four.
  /\b\d{4}[ -]?\d{4}[ -]?\d{4}(?:[ -]?\d{1,7})?\b/g,
  // A PIN code: six digits that are no part of a price or a longer number.
  /(?<![\d,.#-]|\u20b9\s?|\brs\.?\s?|\binr\s?)[1-9]\d{5}(?![\d,.]*\d)/gi,
  /(?<=\bpin(?:[ -]?code)?\W{0,3})[1-9]\d{2} ?\d{3}(?!\d)/gi,
  // "Card ending 1111".
  /(?<=\bending\s(?:in\s|with\s)?)\d{2,4}\b/gi,
];
const MAYBE_SHAPE = /@|\d{4}|[*\u2022\u25cf\u00b7]{3}|[xX]{3}|\bending\b/;

/** Digits and the marks a shop covers digits with. One simple class, so that no text can make it slow. */
const COVERED = /(?<![\p{L}\p{N}])[+\d*\u2022\u25cf\u00b7xX][\d\s*\u2022\u25cf\u00b7xX-]*/gu;
const COVER = /[*\u2022\u25cf\u00b7xX]{3}/;

/** A number with part of it covered, such as "xxxx 1111" or "98******10". */
const coveredIn = (text: string) =>
  [...text.matchAll(COVERED)].filter(([shown]) => COVER.test(shown) && /\d/.test(shown));

export const shapeEchoes = <T extends Piece>(pieces: readonly T[]): Echo<T>[] =>
  pieces.flatMap((piece) =>
    MAYBE_SHAPE.test(piece.text)
      ? [...SHAPES.flatMap((shape) => [...piece.text.matchAll(shape)]), ...coveredIn(piece.text)].map((hit) => ({
          piece,
          start: hit.index,
          end: hit.index + hit[0].trimEnd().length,
        }))
      : [],
  );
