// What a content script may tell the worker. It says nothing about the time, and what it says about its
// address is held against the browser's own word, because a page could have a hand in both.
import {
  exactly,
  type Infer,
  integer,
  list,
  matching,
  object,
  observation,
  oneOf,
  optional,
  tagged,
  target,
  text,
} from '@straight-audit/core';

const deedParts = {
  did: oneOf('click', 'choose', 'untick', 'type', 'dismiss', 'navigate', 'back'),
  target,
  about: optional(text(300)),
};
/** Something the shopper did. The worker adds the time and the number. */
export const deed = object({ ...deedParts, at: text(30) });
export type Deed = Infer<typeof deed>;

export const digest = () => matching(/^[\da-f]{16}$/, 'a digest');

export const fromPage = tagged('is', {
  /** Asked once by each page that has just started. The answer is `Orders`, or nothing when it is not recorded. */
  hello: object({ is: exactly('hello') }),
  /** `nth` counts what this page has reported, so that a picture can be matched with it. */
  seen: object({ is: exactly('seen'), nth: integer(), observation }),
  did: object({ is: exactly('did'), ...deedParts }),
  /** Keyed digests of what was typed in this page so far. It replaces the last one from the same page. */
  typed: object({ is: exactly('typed'), digests: list(digest()) }),
});
export type FromPage = Infer<typeof fromPage>;
