// What the visitor has chosen and what the window allows. Plain signals: the scenes only read them.
import { signal } from '@preact/signals';
import type { Verdict } from '@straight-audit/core';

export type Filter = 'all' | Verdict;

/** Wide enough for the thread to run across beside the shop. */
export const WIDE = '(min-width: 1000px)';

export const createView = () => ({
  wide: signal(false),
  /** Size of the scene the page comes apart in. */
  room: signal({ width: 0, height: 0 }),
  table: signal(false),
  /** Sheets that were switched off, by layer. */
  off: signal<ReadonlySet<string>>(new Set()),
  /** Top of each row on the payment page, by the row's key. Measured once it has been drawn. */
  tops: signal<ReadonlyMap<string, number>>(new Map()),
  filter: signal<Filter>('all'),
  tied: signal(false),
});
export type View = ReturnType<typeof createView>;

export const switchLayer = (off: ReadonlySet<string>, id: string, on: boolean): ReadonlySet<string> => {
  const next = new Set(off);
  if (on) next.delete(id);
  else next.add(id);
  return next;
};
