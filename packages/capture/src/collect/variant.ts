// Sizes and colours. On a product page they are chosen in a list or with buttons; in the bag they are words.
import { attributeOf, tagOf } from '../page/dom.ts';
import { clean } from '../page/text.ts';
import type { Facts } from './facts.ts';
import { isSpotSeen } from './reading.ts';
import type { Token } from './units.ts';
import { isBillWord } from './words.ts';

const ABOUT = /size|colou?r|variant|shade|fabric|pack|style|option/i;

const hints = (element: Element) =>
  ['name', 'id', 'aria-label', 'class'].map((name) => attributeOf(element, name) ?? '').join(' ');

/** What is chosen in a list of sizes. The words are the shop's own, not the shopper's. */
const inLists = ({ reading }: Facts): string[] =>
  reading.page.spots.field
    .filter((spot) => tagOf(spot.element) === 'select' && ABOUT.test(hints(spot.element)) && isSpotSeen(reading, spot))
    .map(({ element }) => (element as HTMLSelectElement).selectedOptions[0]?.text ?? '');

/** Size buttons say which one is on with `aria-pressed`, or only with a class name. */
const onButtons = ({ reading, handles }: Facts): string[] =>
  handles()
    .filter(({ kind, spot, name }) => {
      if (kind !== 'other' || name.length > 24) return false;
      const isOn =
        attributeOf(spot.element, 'aria-pressed') === 'true' ||
        /(?:^|[\s_-])(?:selected|active|chosen|is-on)(?:$|\s)/i.test(attributeOf(spot.element, 'class') ?? '');
      return isOn && isSpotSeen(reading, spot);
    })
    .map(({ name }) => name);

export const variantField = (facts: Facts): string[] =>
  [...inLists(facts), ...onButtons(facts)].map((text) => clean(facts.reading.scrub(text))).filter(Boolean);

const NAMED =
  /\b(?:size|colou?r|variant|shade|\u0938\u093e\u0907\u091c\u093c?|\u0930\u0902\u0917)\s*[:-]?\s*([\p{L}\p{N}][^,|]*)/iu;
const SIZE = /^(?:x{0,3}s|m|x{0,4}l|\dxl|free size)$/i;

/** "2.5 m", "4 to 5 years", "500 g": a size with the unit it is measured in. */
const MEASURE =
  /^(?:(?:uk|us|eu|ind)\s*)?\d+(?:\.\d+)?(?:\s*(?:to|-|\u2013|x|\u00d7)\s*\d+(?:\.\d+)?)?\s*(?:mm|cm|m|met(?:re|er)s?|in|inch(?:es)?|ft|feet|yards?|yrs?|y|years?|months?|ml|l|lit(?:re|er)s?|g|gms?|grams?|kg|\u092e\u0940|\u092e\u0940\u091f\u0930|\u0938\u093e\u0932|\u0935\u0930\u094d\u0937|\u0917\u094d\u0930\u093e\u092e|\u0915\u093f\u0932\u094b)?$/iu;
const BETWEEN = /\s*(?:[|\u00b7]|(?<!\d)[,/]|[,/](?!\d))\s*/;
const LONGEST_PART = 24;
const MOST_PARTS = 4;

/**
 * "Sand, 38" under the name of a shirt, with no word that says it is a colour and a size: a few short parts, or a
 * size with its unit. A number alone may be how many there are. A remark such as "Handmade, natural dyes" looks
 * the same, so whoever compares two of these must not take a remark for another colour.
 */
const isListOfOptions = (text: string): boolean => {
  if (text.length > LONGEST_PART * MOST_PARTS) return false;
  const parts = text.split(BETWEEN).filter(Boolean);
  if (parts.length < 2) return SIZE.test(text) || (MEASURE.test(text) && /\p{L}/u.test(text));
  return parts.length <= MOST_PARTS && parts.every((part) => part.length <= LONGEST_PART && !/[.!?]$/.test(part));
};

/** The words in a line of the bag that say which one it is. The name of the thing is left out: it has commas too. */
export const variantIn = (words: readonly Token[], name = ''): string => {
  const texts = words.map(({ text }) => clean(text)).filter((text) => !name.includes(text));
  const named = texts.flatMap((text, index) => {
    const value = NAMED.exec(text)?.[1];
    if (value) return [clean(value)];
    return /^(?:size|colou?r|variant|shade)\s*:?$/i.test(text) ? [texts[index + 1] ?? ''] : [];
  });
  if (named.length > 0) return named.filter(Boolean).join(', ');
  const sizes = texts.filter((text) => SIZE.test(text));
  if (sizes.length > 0) return sizes.join(', ');
  return texts.find((text) => isListOfOptions(text) && !isBillWord(text)) ?? '';
};
