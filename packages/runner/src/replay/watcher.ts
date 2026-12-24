// Looks at the page whenever something has changed, and writes down what is new.
import type { Observation, Origin, ShopperAction } from '@straight-audit/core';
import { type Book, createBook } from './book.ts';
import type { FoundBy } from './find.ts';
import type { Look } from './look.ts';
import { withOrigins } from './origins.ts';
import type { Picture } from './picture.ts';
import type { Aimed, Pressed } from './press.ts';
import type { Tab } from './tab.ts';

/** How the parts of a look are told apart and pictured. An experiment needs neither. */
export interface Recording {
  readonly origins: (look: Look, typed: readonly string[]) => Promise<ReadonlyMap<string, Origin>>;
  readonly picture: (typed: readonly string[]) => Promise<Picture | null>;
}
export const BARE: Recording = { origins: async () => new Map(), picture: async () => null };

export interface Watcher {
  readonly look: (played: number) => Promise<void>;
  readonly note: (step: Aimed, by: FoundBy, pressed: Extract<Pressed, { done: true }>) => void;
  readonly arrive: () => void;
  readonly type: (text: string) => void;
  /** The latest look, whether or not it was news. */
  readonly last: () => Observation | undefined;
  readonly book: Book;
}

export interface WatcherParts {
  readonly tab: Tab;
  readonly visit: string;
  readonly now: () => string;
  readonly recording: Recording;
  readonly book: Book;
}

const NOWHERE = { role: '', name: '', text: '', css: '' };

/** What a step did, in the words a recording made by hand would use. */
const didOf = (step: Aimed, { told, isOn }: Extract<Pressed, { done: true }>): ShopperAction['did'] => {
  if (step.do === 'fill') return 'type';
  if (step.do !== 'click') return step.do;
  if (!told.isChoice) return 'click';
  return isOn === false ? 'untick' : 'choose';
};

const actionOf = (
  step: Aimed,
  by: FoundBy,
  pressed: Extract<Pressed, { done: true }>,
): Omit<ShopperAction, 'id' | 'at'> => {
  const { recorded, around } = pressed.told;
  const about = step.do === 'choose' && step.target.role === 'combobox' ? step.option : around;
  // Found by its path alone, its words may have changed since the journey was recorded. The page's own count.
  const words = by === 'path' && recorded !== '' ? { name: recorded.slice(0, 200), text: recorded.slice(0, 200) } : {};
  return {
    did: didOf(step, pressed),
    target: { ...step.target, ...words },
    ...(about && { about: about.slice(0, 300).toWellFormed() }),
  };
};

export const watchTab = ({ tab, visit, now, recording, book }: WatcherParts): Watcher => {
  const typed = new Set<string>();
  const touched = new Set<string>();
  let view = '';
  let last: Observation | undefined;
  return {
    book,
    last: () => last,
    async look(played) {
      const shown = await tab.view();
      if (shown === view) return;
      const input = { seq: book.seq(), visit, at: now(), actions: book.pending() };
      const look = await tab.look({ ...input, typed: [...typed], touched: [...touched] });
      view = shown;
      last = look.seen;
      if (!book.isNews(look.seen)) return;
      const seen = withOrigins(look.seen, await recording.origins(look, [...typed]));
      await book.keep(seen, await recording.picture([...typed]).catch(() => null), played);
    },
    note(step, by, pressed) {
      const action = actionOf(step, by, pressed);
      if (action.did === 'choose' || action.did === 'untick') touched.add(pressed.told.recorded || step.target.name);
      book.note(action, now());
    },
    arrive: () => book.note({ did: 'navigate', target: NOWHERE }, now()),
    type: (text) => void typed.add(text),
  };
};

export { createBook };
