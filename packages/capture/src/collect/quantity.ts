// How many of a thing. A quantity is about the shop's own bag, so it may be read, but only from the
// page's markup and never from what somebody types into the field.
import { attributeOf, tagOf } from '../page/dom.ts';
import { clean } from '../page/text.ts';
import type { Spot } from '../page/walk.ts';
import type { Token } from './units.ts';

const MOST = 999;
const LIKELY = 20;
const WRITTEN: readonly RegExp[] = [
  /(?:\bq(?:ty|uantity)\b|\bnos?\b|\u092e\u093e\u0924\u094d\u0930\u093e)\s*[:.\-\u2212(]*\s*(\d{1,3})\b/iu,
  /(?:^|\s)[x\u00d7]\s*(\d{1,3})\b/iu,
  /\b(\d{1,3})\s*[x\u00d7](?:\s|$)/iu,
  /\b(\d{1,3})\s*(?:pcs?|pieces?|items?|nos)\b/iu,
];

const toCount = (text: string | null | undefined): number | undefined => {
  const count = /^\s*\d{1,3}\s*$/.test(text ?? '') ? Number(text) : 0;
  return count > 0 && count <= MOST ? count : undefined;
};

/** The number the page put in its own markup: the chosen option, or the value the field was drawn with. */
const inField = ({ element }: Spot): number | undefined =>
  toCount(
    tagOf(element) === 'select'
      ? (element as HTMLSelectElement).selectedOptions[0]?.text.replace(/\D+/g, ' ')
      : attributeOf(element, 'value'),
  );

/** A number standing alone in the line. "Size 38" also has one, so the word before it is looked at. */
const alone = (words: readonly Token[]): number | undefined => {
  for (const [index, { text }] of words.entries()) {
    const count = toCount(clean(text));
    const before = clean(words[index - 1]?.text ?? '');
    if (count !== undefined && count <= LIKELY && !/\b(?:size|colou?r|pack|set)\s*:?$/i.test(before)) return count;
  }
  return undefined;
};

export const quantityOf = (words: readonly Token[], fields: readonly Spot[]): number | undefined => {
  const [field] = fields.map(inField).filter((count) => count !== undefined);
  if (field !== undefined) return field;
  const text = clean(words.map((token) => token.text).join(' '));
  for (const pattern of WRITTEN) {
    const count = toCount(pattern.exec(text)?.[1]);
    if (count !== undefined) return count;
  }
  return alone(words);
};

/** The name without "x 2" or "Qty 1", which are kept as a number instead. */
export const withoutQuantity = (label: string): string =>
  clean(
    label
      .replace(/\bq(?:ty|uantity)\s*[:.-]?\s*\d{1,3}\b/giu, ' ')
      .replace(/(?:^|\s)[x\u00d7]\s*\d{1,3}(?=\s|$)|\s\d{1,3}\s*[x\u00d7](?=\s|$)/giu, ' ')
      .replace(/\s+\d{1,2}$/u, ''),
  ) || label;
