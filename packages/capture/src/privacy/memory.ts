// Remembers what was typed for as long as the page lives, to find it again where the page repeats it.
// It stays in this object: it is not stored, reported or sent. Only keyed digests of its words are given to a
// host that follows the shopper to the next page.
import { asksAboutPerson } from '../page/asks.ts';
import { type Carried, digestsOf } from './carried.ts';
import { typedIn } from './mask.ts';
import type { TypedValues } from './needles.ts';

export interface Memory {
  /** Call when a field changes. */
  readonly note: (field: Element) => void;
  /** Call when the shopper has left it. */
  readonly settle: (field: Element) => void;
  readonly values: () => TypedValues;
}

type Known = Iterable<string> & { readonly carried?: Carried };

export const createMemory = (known: Known = []): Memory => {
  const { carried } = known;
  const kept = new Set<string>(known);
  /** Still being typed. Only the last form of each counts, or "As" on the way to "Asha" would be hidden too. */
  const latest = new Map<Element, string>();

  /** A code typed one digit to a box is one value, and it is gone once its boxes are. */
  const singles = () => [...latest.values()].filter((value) => value.length === 1).join('');
  const all = () => new Set([...kept, ...latest.values(), singles()].filter((value) => value.length > 1));

  const note = (field: Element) => {
    if (!asksAboutPerson(field)) return;
    const value = typedIn(field);
    if (value !== '') latest.set(field, value);
    // At once, because the page may be gone before the shopper leaves the field.
    carried?.learn('typed', digestsOf(all(), carried));
  };

  return {
    note,
    settle: (field) => {
      note(field);
      const value = latest.get(field);
      if (value !== undefined && value.length > 1) kept.add(value);
    },
    values: () => Object.assign(all(), carried && { carried }),
  };
};
