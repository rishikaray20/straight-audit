// Sizes and colours. On a product page they are chosen in a list or with buttons; in the bag they are words.
import { attributeOf, tagOf } from '../page/dom.ts';
import { clean } from '../page/text.ts';
import type { Facts } from './facts.ts';
import { isSpotSeen } from './reading.ts';
import type { Token } from './units.ts';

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

/** The words in a line of the bag that say which one it is. */
export const variantIn = (words: readonly Token[]): string => {
  const texts = words.map(({ text }) => clean(text));
  const named = texts.flatMap((text, index) => {
    const value = NAMED.exec(text)?.[1];
    if (value) return [clean(value)];
    return /^(?:size|colou?r|variant|shade)\s*:?$/i.test(text) ? [texts[index + 1] ?? ''] : [];
  });
  return (named.length > 0 ? named : texts.filter((text) => SIZE.test(text))).filter(Boolean).join(', ');
};
