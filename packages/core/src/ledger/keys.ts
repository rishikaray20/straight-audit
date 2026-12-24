import type { Role } from '../contract/index.ts';
import { remember } from '../remember.ts';
import { plain, WORDS, withoutQuantity } from './words.ts';

/** Spellings of one word, so a fee named in Hindi at one step is the same fee in English at the next. */
const SPELLINGS: readonly (readonly [RegExp, string])[] = [
  [/^(?:packing|पैकिंग|पैकेजिंग)$/u, 'packaging'],
  [/^(?:suvidha|सुविधा)$/u, 'convenience'],
  [/^प्लेटफ\u093c?ॉर्म$/u, 'platform'],
  [/^हैंडलिंग$/u, 'handling'],
];
const FEE_WORDS =
  /^(?:fees?|charges?|cost|amount|shulk|kharcha|ka|का|शुल्क|चार्ज|खर्च|gst|tax|taxes|incl|including|inclusive|of|all|total|applied|\d+%?)$/u;

/** The words that say which fee it is: "Handling charges (incl. GST)" and "Handling fee" are both "handling". */
export const feeWords = remember((label: string): readonly string[] => {
  if (WORDS.cod.test(plain(label))) return ['cash', 'on', 'delivery'];
  return plain(label)
    .split(' ')
    .filter((word) => word !== '' && !FEE_WORDS.test(word))
    .map((word) => SPELLINGS.find(([spelling]) => spelling.test(word))?.[1] ?? word);
});

const taxKey = (label: string) => /\b(?:cgst|sgst|utgst|cess)\b/.exec(plain(label))?.[0] ?? 'tax';
const tipKey = (label: string) => (/(?<![^ ])(?:tips?|टिप)(?![^ ])/u.test(plain(label)) ? 'tip' : 'donation');

const KEYS: Partial<Readonly<Record<Role, (label: string) => string>>> = {
  delivery: () => 'delivery',
  fee: (label) => [...feeWords(label), 'fee'].join(' '),
  'tax-added': taxKey,
  'tax-included': taxKey,
  tip: tipKey,
  'round-off': () => 'round off',
  subtotal: () => 'subtotal',
};

/** Room is left for the number that tells two things with one name apart. */
const MOST_LETTERS = 180;

/** A name for a thing on a bill that stays the same when a shop words it a little differently at each step. */
export const keyOf = (label: string, role: Role): string => {
  const key = KEYS[role]?.(label) ?? withoutQuantity(label);
  return (key === '' ? role : key).slice(0, MOST_LETTERS).toWellFormed();
};
