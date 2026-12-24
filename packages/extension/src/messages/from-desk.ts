// What the panel, the report and the library may ask of the worker.
import { exactly, type Infer, integer, object, oneOf, PATTERNS, tagged, text } from '@straight-audit/core';

const book = () => text(64);

export const fromDesk = tagged('ask', {
  start: object({ ask: exactly('start'), tab: integer(), window: integer(), site: text(200) }),
  /** Both answers to the question the recording is waiting on. The browser has asked by then. */
  allow: object({ ask: exactly('allow') }),
  refuse: object({ ask: exactly('refuse') }),
  finish: object({ ask: exactly('finish') }),
  discard: object({ ask: exactly('discard') }),
  goOn: object({ ask: exactly('goOn') }),
  /** The last result has been read. */
  dismiss: object({ ask: exactly('dismiss') }),
  answer: object({ ask: exactly('answer'), book: book(), pattern: oneOf(...PATTERNS), text: text() }),
  remove: object({ ask: exactly('remove'), book: book() }),
  removeAll: object({ ask: exactly('removeAll') }),
});
export type FromDesk = Infer<typeof fromDesk>;
