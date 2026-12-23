// Everything a shopper can press, tick or choose, with its words and what it does.

import type { Control } from '@straight-audit/core';
import { attributeOf, closest, isChecked, matches } from '../page/dom.ts';
import { createNames, isInput, type Names } from '../page/names.ts';
import type { Spot } from '../page/walk.ts';
import { kindOfWords } from './kinds.ts';
import { isRunSeen, isSpotSeen, type Reading } from './reading.ts';

export interface Handle {
  readonly spot: Spot;
  /** What to measure: the box itself, or its label when the box is hidden and drawn by the style sheet. */
  readonly shown: Spot;
  /** Where its words stand, for their size and colour. */
  readonly words: Spot;
  readonly name: string;
  readonly kind: Control['kind'];
  readonly checked?: boolean;
}

const CHOICE = /^(?:checkbox|radio)$/;
const BUTTON = /^(?:submit|button|image|reset)$/;
const MENUS = 'nav, header, footer, [role="navigation"], [role="banner"], [role="contentinfo"]';
const LONGEST_LINK = 80;

export const namesFor = (reading: Reading): Names =>
  createNames(reading.page, reading.scrub, (run) => isRunSeen(reading, run));

const choiceKind = ({ element, role }: Spot): 'checkbox' | 'radio' => {
  const type = role ?? attributeOf(element, 'type');
  return type === 'checkbox' || type === 'switch' ? 'checkbox' : 'radio';
};

const isChoice = (spot: Spot) =>
  isInput(spot, CHOICE) || /^(?:checkbox|radio|switch|option|menuitemradio)$/.test(spot.role ?? '');

const stateOf = (spot: Spot): boolean =>
  spot.tag === 'input'
    ? isChecked(spot.element as HTMLInputElement)
    : (attributeOf(spot.element, 'aria-checked') ?? attributeOf(spot.element, 'aria-selected')) === 'true';

const readChoice = (reading: Reading, names: Names, spot: Spot): Handle[] => {
  const label = names.labelOf(spot);
  const shown = [spot, label].find((candidate) => candidate && isSpotSeen(reading, candidate));
  if (!shown) return [];
  const name = names.nameOf(spot);
  return [{ spot, shown, words: label ?? spot, name, kind: choiceKind(spot), checked: stateOf(spot) }];
};

const readButton = (reading: Reading, names: Names, spot: Spot): Handle[] => {
  if (!isSpotSeen(reading, spot)) return [];
  const name = names.nameOf(spot);
  return [{ spot, shown: spot, words: spot, name, kind: kindOfWords(name) }];
};

/** Most links only lead around the shop. The ones that answer or go on are kept, wherever they are. */
const readLink = (reading: Reading, names: Names, spot: Spot): Handle[] => {
  if (closest(spot.element, MENUS)) return [];
  if (spot.role !== 'button' && kindOfWords(names.rawIn(spot)) === 'other') return [];
  const name = names.nameOf(spot);
  if (name === '' || name.length > LONGEST_LINK) return [];
  const kind = kindOfWords(name);
  if (kind === 'other' && spot.role !== 'button') return [];
  if (!isSpotSeen(reading, spot)) return [];
  return [{ spot, shown: spot, words: spot, name, kind: kind === 'other' ? 'link' : kind }];
};

const isInsideAnother = ({ element }: Spot) =>
  !matches(element, 'button, a, input') && closest(element, 'button, a[href], label') !== null;

export const readHandles = (reading: Reading, names: Names): Handle[] => {
  const { spots } = reading.page;
  const pressable = [
    ...spots.control.filter((spot) => !isChoice(spot)),
    ...spots.input.filter((spot) => isInput(spot, BUTTON)),
  ];
  const handles = [
    ...pressable.filter((spot) => !isInsideAnother(spot)).flatMap((spot) => readButton(reading, names, spot)),
    ...[...spots.input, ...spots.control].filter(isChoice).flatMap((spot) => readChoice(reading, names, spot)),
    ...spots.link.flatMap((spot) => readLink(reading, names, spot)),
  ];
  return handles.sort((left, right) => left.spot.at - right.spot.at);
};

export const isTickable = ({ kind }: Handle): boolean => kind === 'checkbox' || kind === 'radio';
