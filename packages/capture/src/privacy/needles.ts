// Turns what was typed into the forms a shop may repeat it in. These values live in memory only.

import type { Carried } from './carried.ts';
import { squash } from './fold.ts';

/**
 * What the shopper typed. It never leaves the page: it is used to find where the page repeats it. What was
 * typed on an earlier page comes along as `carried`, by its digests alone.
 */
export type TypedValues = ReadonlySet<string> & { readonly carried?: Carried };

/** Letters and digits folded to one form, with everything between them left out. */
export interface Needle {
  readonly text: string;
  /** Short values must be a whole word, or "Asha" would hide "Ashak" and "411" would hide a price. */
  readonly wholeWord: boolean;
}

export const SHORTEST = 3;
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

export const isDigits = (squashed: string): boolean => /^\d+$/.test(squashed);

export const formsOf = (value: string): string[] => {
  const whole = squash(value);
  if (isDigits(whole)) return digitForms(whole);
  const local = /^([^@\s]+)@/.exec(value)?.[1];
  return [whole, ...(local === undefined ? wordForms(value).map(squash) : [squash(local)])];
};

export const needlesOf = (typed: TypedValues): Needle[] => {
  const forms = [...typed].flatMap(formsOf).filter((form) => form.length >= SHORTEST);
  return [...new Set(forms)].map((text) => ({ text, wholeWord: text.length < LONG }));
};
