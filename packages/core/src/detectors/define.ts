import {
  type Detector,
  type Evidence,
  type Finding,
  type PatternId,
  RECORD_LIMIT,
  type RequirementId,
} from '../contract/index.ts';
import type { CopyKey } from '../copy/index.ts';
import { THRESHOLDS } from './thresholds.ts';

/** A finding before it is numbered. Its sentences are keys of the copy deck, so a missing one cannot compile. */
export interface Draft extends Omit<Finding, 'id' | 'pattern' | 'say' | 'check'> {
  readonly say: CopyKey;
  readonly check: CopyKey;
}

interface Definition {
  readonly pattern: PatternId;
  readonly requires: readonly RequirementId[];
  readonly question?: CopyKey;
  readonly look: (evidence: Evidence) => readonly Draft[];
}

/** What every pattern on the way to payment needs before its silence means anything. */
export const WHOLE_PURCHASE = [
  'recording-finished',
  'recording-whole',
  'product-seen',
  'cart-seen',
  'payment-seen',
  'frames-readable',
] as const satisfies readonly RequirementId[];

const foundFirst = (drafts: readonly Draft[]) => [
  ...drafts.filter(({ strength }) => strength === 'found'),
  ...drafts.filter(({ strength }) => strength !== 'found'),
];

export const defineDetector = ({ look, ...rest }: Definition): Detector => ({
  ...rest,
  run: (evidence) =>
    foundFirst(look(evidence))
      .slice(0, THRESHOLDS.findingsPerPattern)
      .map((draft, index) => ({
        id: `${rest.pattern}-${index + 1}`,
        pattern: rest.pattern,
        ...draft,
        // A longer list would make the whole pack unreadable. The first records are the ones to look at.
        records: draft.records.slice(0, RECORD_LIMIT),
      })),
});

const WORD_LIMIT = 300;
const HALF_CHARACTER = /[\uD800-\uDBFF]$/;

/** Words from a page, short enough for a finding, never cut through the middle of a character. */
export const quote = (text: string): string =>
  text.length <= WORD_LIMIT ? text : text.slice(0, WORD_LIMIT).replace(HALF_CHARACTER, '');

/** One form for text that differs only in case and spaces. */
export const folded = (text: string) => text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

/** Keeps the first of each, so a box or a claim that stays on screen for five steps is one finding. */
export const firstOfEach = <T>(items: readonly T[], keyOf: (item: T) => string): T[] => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = folded(keyOf(item));
    return !seen.has(key) && seen.add(key);
  });
};
