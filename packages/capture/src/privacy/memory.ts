// Remembers what was typed for as long as the page lives, to find it again where the page repeats it.
// It stays in this object: it is not stored, reported or sent.
import { asksAboutPerson } from '../page/asks.ts';
import { typedIn } from './mask.ts';
import type { TypedValues } from './needles.ts';

export interface Memory {
  /** Call when a field changes. */
  readonly note: (field: Element) => void;
  /** Call when the shopper has left it. */
  readonly settle: (field: Element) => void;
  readonly values: () => TypedValues;
}

export const createMemory = (known: Iterable<string> = []): Memory => {
  const kept = new Set<string>(known);
  /** Still being typed. Only the last form of each counts, or "As" on the way to "Asha" would be hidden too. */
  const latest = new Map<Element, string>();

  const note = (field: Element) => {
    if (!asksAboutPerson(field)) return;
    const value = typedIn(field);
    if (value !== '') latest.set(field, value);
  };
  /** A code typed one digit to a box is one value, and it is gone once its boxes are. */
  const singles = () => [...latest.values()].filter((value) => value.length === 1).join('');

  return {
    note,
    settle: (field) => {
      note(field);
      const value = latest.get(field);
      if (value !== undefined && value.length > 1) kept.add(value);
    },
    values: () => new Set([...kept, ...latest.values(), singles()].filter((value) => value.length > 1)),
  };
};
