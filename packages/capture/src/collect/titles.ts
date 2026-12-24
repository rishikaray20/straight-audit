// The name of a thing in the bag, among the sizes, badges and buttons that share its line.
import { closest } from '../page/dom.ts';
import { clean } from '../page/text.ts';
import type { Entry } from './entries.ts';
import type { Facts } from './facts.ts';
import { isRunSeen, type Reading } from './reading.ts';
import type { Token } from './units.ts';
import { couldName, isDetail } from './words.ts';

const TITLE = 'h1, h2, h3, h4, h5, h6, a, strong, b, [class*="title"], [class*="name"]';

const canName = (reading: Reading, { run, text }: Token): boolean =>
  couldName(text) && !isDetail(clean(text)) && isRunSeen(reading, run);

/** The name set apart from the rest of the line, as a heading, a link or bold words. */
export const headToken = (reading: Reading, { words }: Pick<Entry, 'words'>): Token | undefined =>
  words.find((token) => closest(token.run.parent, TITLE) !== null && canName(reading, token));

/** The heading or link in the line. A badge such as "Bestseller" often stands before it. */
export const titleToken = ({ reading }: Facts, entry: Entry): Token | undefined =>
  headToken(reading, entry) ?? entry.words.find((token) => canName(reading, token));

export const titleOf = (facts: Facts, entry: Entry): string => clean(titleToken(facts, entry)?.text ?? entry.label);
