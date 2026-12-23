// The fields of a form: what each one asks for and whether it must be filled. Never what is in it.
import { type Field, LIST_LIMIT } from '@straight-audit/core';
import { asksOf } from '../page/asks.ts';
import { attributeOf, hasAttribute } from '../page/dom.ts';
import { isInput } from '../page/names.ts';
import { cut } from '../page/text.ts';
import type { Spot } from '../page/walk.ts';
import type { Facts } from './facts.ts';
import { isSpotSeen } from './reading.ts';

const NOT_TYPED = /^(?:hidden|submit|button|image|reset|checkbox|radio|range|color|file)$/;

export interface ReadField {
  readonly field: Field;
  readonly spot: Spot;
}

const isRequired = ({ element }: Spot, label: string): boolean =>
  hasAttribute(element, 'required') ||
  attributeOf(element, 'aria-required') === 'true' ||
  /\*\s*$|\(required\)/i.test(label);

/** One box for each digit of a code. Six boxes ask one thing. */
const isDigitBox = (spot: Spot): boolean => attributeOf(spot.element, 'maxlength') === '1';

/** The words just before a field, for forms that forgot to connect their labels. */
const wordsBefore = ({ reading }: Facts, spot: Spot): string => {
  const before = reading.page.runs[spot.from - 1];
  const line = before && reading.lines.find(({ runs }) => runs.includes(before));
  return line && line.text.length <= 80 ? line.text : '';
};

export const readFields = (facts: Facts): ReadField[] => {
  const { reading, names } = facts;
  const spots = [...reading.page.spots.input.filter((spot) => !isInput(spot, NOT_TYPED)), ...reading.page.spots.field]
    .filter((spot) => isSpotSeen(reading, spot))
    .sort((left, right) => left.at - right.at);
  const found: ReadField[] = [];
  let inCode = false;
  for (const spot of spots) {
    if (found.length === LIST_LIMIT) break;
    const label = names.nameOf(spot) || wordsBefore(facts, spot);
    const digit = isDigitBox(spot);
    if (digit && inCode) continue;
    inCode = digit;
    const id = `${reading.id}.f${found.length + 1}`;
    reading.keep(id, spot.element);
    const field: Field = {
      id,
      label: cut(label, 200),
      asks: digit ? 'otp' : asksOf(spot.element, label),
      required: isRequired(spot, label),
      origin: reading.originOf(spot.element, spot),
    };
    found.push({ field, spot });
  }
  return found;
};
