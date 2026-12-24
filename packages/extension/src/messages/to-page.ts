// What the worker asks of a content script, and the answers it gets.
import { bool, decimal, type Infer, integer, list, object, rect, type ShopperAction, text } from '@straight-audit/core';

/** What a page needs to know to take the recording further. */
export interface Orders {
  readonly seq: number;
  readonly visit: string;
  readonly key: string;
  readonly digests: readonly string[];
  readonly actions: readonly ShopperAction[];
  readonly touched: readonly string[];
}

export type ToPage =
  /** Look now and report what has changed, so that a picture shows what was recorded. */
  | { readonly do: 'look' }
  | { readonly do: 'measure' }
  /** What was typed in other pages and frames of this recording, as digests. */
  | { readonly do: 'hide'; readonly digests: readonly string[] }
  | { readonly do: 'stop' };

/** What a picture taken now must not show, and how to find places on it. */
export const measured = object({
  nth: integer(),
  /** False when the page was scrolled after it was last reported, so its places no longer fit. */
  still: bool(),
  areas: list(rect),
  /** Frames this page cannot read: the whole of each, and the part its own page is drawn in. */
  frames: list(object({ origin: text(200), outer: rect, inner: rect })),
  view: object({ w: integer(), h: integer() }),
  scale: decimal(),
});
export type Measured = Infer<typeof measured>;
