// Turns what was typed into the forms a shop may repeat it in. These values live in memory only.

/** What the shopper typed. It never leaves the page: it is used to find where the page repeats it. */
export type TypedValues = ReadonlySet<string>;

/** Letters and digits in lower case, with everything between them left out. */
export interface Needle {
  readonly text: string;
  /** Short values must be a whole word, or "Asha" would hide "Ashak" and "411" would hide a price. */
  readonly wholeWord: boolean;
}

const LETTER_OR_DIGIT = /[\p{L}\p{N}\p{M}]/u;
const PLAIN = /[a-z\d]/i;
/** Asked of every character of a page, so the plain ones are answered by the cheaper question. */
export const isWordCharacter = (character: string): boolean =>
  character < '\u0080' ? PLAIN.test(character) : LETTER_OR_DIGIT.test(character);

export const squash = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, '');

const SHORTEST = 3;
const LONG = 8;
const PHONE = 10;
const CARD = 12;
const NAME_WORDS = 4;

const digitForms = (digits: string): string[] => {
  const forms = [digits];
  if (digits.length > PHONE && digits.length < CARD + 2) forms.push(digits.slice(-PHONE));
  if (digits.length >= CARD) forms.push(digits.slice(-4));
  return forms;
};

/** "Asha Rao" may come back as "Asha". An address may come back in parts, one to a line. */
const wordForms = (value: string): string[] => {
  const words = value.split(/\s+/).filter(Boolean);
  const looksLikeName = words.length <= NAME_WORDS && words.every((word) => /^[\p{L}\p{M}.'-]+$/u.test(word));
  return looksLikeName ? words : value.split(/[,;\n]+/);
};

const formsOf = (value: string): string[] => {
  const whole = squash(value);
  if (/^\d+$/.test(whole)) return digitForms(whole);
  const local = /^([^@\s]+)@/.exec(value)?.[1];
  return [whole, ...(local === undefined ? wordForms(value).map(squash) : [squash(local)])];
};

export const needlesOf = (typed: TypedValues): Needle[] => {
  const forms = [...typed].flatMap(formsOf).filter((form) => form.length >= SHORTEST);
  return [...new Set(forms)].map((text) => ({ text, wholeWord: text.length < LONG }));
};
