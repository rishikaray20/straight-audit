// The name of a thing in the bag, among the sizes, badges and buttons that share its line.
import { closest } from '../page/dom.ts';
import { clean } from '../page/text.ts';
import type { Entry } from './entries.ts';
import type { Facts } from './facts.ts';
import { isRunSeen } from './reading.ts';
import type { Token } from './units.ts';
import { couldName, isDetail } from './words.ts';

const TITLE = 'h1, h2, h3, h4, h5, h6, a, strong, b, [class*="title"], [class*="name"]';

const canName = ({ reading }: Facts, { run, text }: Token): boolean =>
  couldName(text) && !isDetail(clean(text)) && isRunSeen(reading, run);

/** The heading or link in the line. A badge such as "Bestseller" often stands before it. */
export const titleToken = (facts: Facts, entry: Entry): Token | undefined => {
  const naming = entry.words.filter((token) => canName(facts, token));
  return naming.find(({ run }) => closest(run.parent, TITLE) !== null) ?? naming[0];
};

export const titleOf = (facts: Facts, entry: Entry): string => clean(titleToken(facts, entry)?.text ?? entry.label);
