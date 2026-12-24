// The fields of a form: what each one asks for and whether it must be filled. Never what is in it.
import { type Field, LIST_LIMIT } from '@straight-audit/core';
import { asksOf } from '../page/asks.ts';
import { attributeOf, hasAttribute } from '../page/dom.ts';
import { isInput } from '../page/names.ts';
import { cut } from '../page/text.ts';
import type { Spot } from '../page/walk.ts';
import type { Facts } from './facts.ts';
import type { Handle } from './handles.ts';
import { isSpotSeen } from './reading.ts';

const NOT_TYPED = /^(?:hidden|submit|button|image|reset|checkbox|radio|range|color|file)$/;
const TICKED = /^(?:checkbox|radio)$/;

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

interface Asked {
  readonly spot: Spot;
  readonly label: string;
  readonly asks: Field['asks'];
  readonly required: boolean;
}

/** Fields to type in or to pick from. Boxes for the digits of one code count once. */
const typedFields = (facts: Facts): Asked[] => {
  const { reading, names } = facts;
  const spots = [...reading.page.spots.input.filter((spot) => !isInput(spot, NOT_TYPED)), ...reading.page.spots.field]
    .filter((spot) => isSpotSeen(reading, spot))
    .sort((left, right) => left.at - right.at);
  return spots.flatMap((spot, index) => {
    const digit = isDigitBox(spot);
    const before = spots[index - 1];
    if (digit && before && isDigitBox(before)) return [];
    const label = names.nameOf(spot) || wordsBefore(facts, spot);
    return [{ spot, label, asks: digit ? 'otp' : asksOf(spot.element, label), required: isRequired(spot, label) }];
  });
};

/** Boxes and choices that must be ticked before going on. All the others can be passed over, so they ask nothing. */
const forcedTicks = (facts: Facts): Asked[] => {
  const boxes = facts.handles().filter(({ spot }) => isInput(spot, TICKED));
  const groupOf = ({ spot, kind }: Handle) => (kind === 'radio' && attributeOf(spot.element, 'name')) || spot;
  return [...Map.groupBy(boxes, groupOf).values()].flatMap((asked) => {
    const [first] = asked;
    if (!first || !asked.some(({ spot, name }) => isRequired(spot, name))) return [];
    return [{ spot: first.spot, label: asked.map(({ name }) => name).join(' / '), asks: 'other', required: true }];
  });
};

export const readFields = (facts: Facts): ReadField[] =>
  [...typedFields(facts), ...forcedTicks(facts)]
    .sort((left, right) => left.spot.at - right.spot.at)
    .slice(0, LIST_LIMIT)
    .map(({ spot, label, asks, required }, index) => {
      const { reading } = facts;
      const id = `${reading.id}.f${index + 1}`;
      reading.keep(id, spot.element);
      const field = { id, label: cut(label, 200), asks, required, origin: reading.originOf(spot.element, spot) };
      return { field, spot };
    });
