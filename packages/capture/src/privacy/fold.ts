// One way to write each letter and digit, so that a word is found whichever way a page writes it: in capitals,
// with an accent as a character of its own, in wide or joined letters, or in the digits of another script.

const LETTER_OR_DIGIT = /[\p{L}\p{N}\p{M}]/u;
const PLAIN = /[a-z\d]/i;
/** Asked of every character of a page, so the plain ones are answered by the cheaper question. */
export const isWordCharacter = (character: string): boolean =>
  character < '\u0080' ? PLAIN.test(character) : LETTER_OR_DIGIT.test(character);

/** The zeros of the scripts a shop in India may count in, and of wide digits. The other nine follow each. */
const ZEROS = [
  ...[0x0660, 0x06f0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66, 0x1c50, 0xabf0],
  0xff10,
];
const OTHER_DIGIT = new RegExp(
  `[${ZEROS.map((zero) => `${String.fromCharCode(zero)}-${String.fromCharCode(zero + 9)}`).join('')}]`,
  'g',
);
const digitOf = (character: string): string => {
  const code = character.charCodeAt(0);
  return String(code - (ZEROS.findLast((zero) => zero <= code) ?? code));
};

/** Every place in the text stays where it is. */
export const withPlainDigits = (text: string): string => text.replace(OTHER_DIGIT, digitOf);

/** An accent is often left out when a name is typed, and often put back when it is shown. */
const ACCENT = /[\u0300-\u036f]/g;
/** By way of the capital, because some letters have two small forms. */
const foldOther = (character: string): string =>
  withPlainDigits(character.normalize('NFKD').replace(ACCENT, '').toUpperCase().toLowerCase()).replace(
    /[^\p{L}\p{N}\p{M}]+/gu,
    '',
  );

const folded = new Map<string, string>();
/** Bounded by what a script has: a page that writes every character there is must not fill the memory. */
const MOST_FOLDED = 5000;

/** The letters and digits this one stands for, in lower case. Nothing for a mark or a space. */
export const foldCharacter = (character: string): string => {
  if (character < '\u0080') return PLAIN.test(character) ? character.toLowerCase() : '';
  const known = folded.get(character);
  if (known !== undefined) return known;
  if (folded.size >= MOST_FOLDED) folded.clear();
  const form = LETTER_OR_DIGIT.test(character) ? foldOther(character) : '';
  folded.set(character, form);
  return form;
};

/** The letters and digits of a text, with everything between them left out. */
export const squash = (text: string): string => Array.from(text, foldCharacter).join('');
