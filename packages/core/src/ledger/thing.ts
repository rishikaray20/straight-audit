import type { PriceRow, Role } from '../contract/index.ts';
import { feeWords, keyOf } from './keys.ts';
import { isWithin, namesThing, type Phrase, phrase, WORDS } from './words.ts';

/** Words said somewhere on a page, ready to be compared with the things on a bill. */
export interface Saying extends Phrase {
  readonly feeWords: ReadonlySet<string>;
}
export const saying = (text: string): Saying => ({ ...phrase(text), feeWords: new Set(feeWords(text)) });

/** Something on a bill, described well enough to look for it elsewhere in the journey. */
export interface Thing extends Saying {
  readonly key: string;
  readonly role: Role;
  readonly amount: number;
  readonly pieces: number;
}

export const thingOf = ({ label, quantity }: PriceRow, role: Role, amount: number): Thing => ({
  ...saying(label),
  key: keyOf(label, role),
  role,
  amount,
  pieces: quantity ?? 1,
});

const speaksOfFee = (said: Saying, thing: Thing): boolean => {
  if (WORDS.cod.test(thing.words)) return WORDS.codPicked.test(said.words);
  return isWithin(thing.feeWords, said.feeWords);
};

/** Whether a sentence, a control or a notice is about this thing. */
export const speaksOf = (said: Saying, thing: Thing): boolean => {
  if (thing.role === 'delivery') return WORDS.delivery.test(said.words);
  if (thing.role === 'tax-added') return WORDS.tax.test(said.words);
  if (thing.role === 'tip') return WORDS.tip.test(said.words);
  return thing.role === 'fee' ? speaksOfFee(said, thing) : namesThing(said, thing);
};
