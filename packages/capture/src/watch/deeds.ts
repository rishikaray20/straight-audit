// Turns what the shopper did into one of the few things an observation can say. Only trusted events reach
// this file. It never reads what was typed.
import type { ShopperAction } from '@straight-audit/core';
import { kindOfWords } from '../collect/kinds.ts';
import { asksAboutPerson } from '../page/asks.ts';
import { attributeOf, isChecked, tagOf } from '../page/dom.ts';
import { pressedAt } from './target.ts';

export interface Deed {
  readonly did: ShopperAction['did'];
  readonly element: Element;
  /** For a choice from a list about the shop, such as a size: the words chosen. */
  readonly chose?: string;
  /** The second press of a double click. */
  readonly again?: boolean;
}

const inputType = (element: Element): string => (attributeOf(element, 'type') ?? 'text').toLowerCase();
const TICKED = /^(?:checkbox|radio)$/;
const PRESSED = /^(?:submit|button|image|reset)$/;

/** Fields and boxes say for themselves when they change, so a press on one is not counted as well. */
const tellsItself = (element: Element): boolean => {
  const tag = tagOf(element);
  if (tag === 'label') return (element as HTMLLabelElement).control !== null;
  return tag === 'select' || tag === 'textarea' || (tag === 'input' && !PRESSED.test(inputType(element)));
};

const CHOICES = /^(?:checkbox|radio|switch|option|menuitemradio)$/;
const isOn = (element: Element) =>
  (attributeOf(element, 'aria-checked') ?? attributeOf(element, 'aria-selected')) === 'true';

/** Asked before the page reacts, so a box drawn by a script still shows its old state. */
export const readPress = (hit: Element): Deed | null => {
  const element = pressedAt(hit);
  if (!element || tellsItself(element)) return null;
  const role = attributeOf(element, 'role') ?? '';
  if (!CHOICES.test(role)) return { did: 'click', element };
  return { did: /^(?:checkbox|switch)$/.test(role) && isOn(element) ? 'untick' : 'choose', element };
};

export const readChange = (element: Element): Deed => {
  if (tagOf(element) === 'select') {
    const chose = asksAboutPerson(element) ? undefined : (element as HTMLSelectElement).selectedOptions[0]?.text;
    return { did: 'choose', element, ...(chose !== undefined && { chose }) };
  }
  if (tagOf(element) !== 'input' || !TICKED.test(inputType(element))) return { did: 'type', element };
  return { did: isChecked(element as HTMLInputElement) ? 'choose' : 'untick', element };
};

/** Saying no to a request, or closing it, is told apart from other presses because it can come back. */
export const isDismissal = (name: string): boolean => /^(?:close|decline)$/.test(kindOfWords(name));
