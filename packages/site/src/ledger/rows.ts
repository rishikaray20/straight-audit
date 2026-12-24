// The thirteen rows of the ledger page, in the order that matters: found first, loose ends last.
import { type Assessment, type Finding, type RequirementId, type Section, VERDICTS } from '@straight-audit/core';
import { isCopyKey, say, sayFinding } from '@straight-audit/core/copy';
import { sayNumber } from '../journey/story.ts';
import type { Filter } from '../journey/view.ts';

export interface LedgerRow {
  readonly pattern: Section['pattern'];
  readonly verdict: Section['verdict'];
  readonly name: string;
  readonly says: string;
}

const sayFound = (findings: readonly Finding[]) => {
  const [first] = findings;
  if (!first) return '';
  const more =
    findings.length > 1 ? ` ${say('book.more', { count: sayNumber(findings.length - 1).toLowerCase() })}` : '';
  return `${sayFinding(first)}${more}`;
};

const saySection = ({ pattern, verdict, missing, findings }: Section, all: readonly Finding[]): string => {
  if (verdict === 'found' || verdict === 'needs-eyes') return sayFound(all.filter(({ id }) => findings.includes(id)));
  const key = verdict === 'straight' ? `book.clear.${pattern}` : `missing.${missing[0] ?? 'person-needed'}`;
  return say(isCopyKey(key) ? key : 'verdict.straight.means');
};

export const toRows = ({ sections, findings }: Assessment): LedgerRow[] =>
  sections
    .map((section) => ({
      pattern: section.pattern,
      verdict: section.verdict,
      name: say(`pattern.${section.pattern}`),
      says: saySection(section, findings),
    }))
    .toSorted((left, right) => VERDICTS.indexOf(left.verdict) - VERDICTS.indexOf(right.verdict));

export const countOf = (rows: readonly LedgerRow[], filter: Filter) =>
  filter === 'all' ? rows.length : rows.filter(({ verdict }) => verdict === filter).length;

export const sayCount = (rows: readonly LedgerRow[]) => {
  const loose = countOf(rows, 'loose-end');
  if (rows.length === loose) return say('book.count.none', { loose: sayNumber(loose) });
  const tested = sayNumber(rows.length - loose);
  return loose === 1 ? say('book.count.one', { tested }) : say('book.count', { tested, loose: sayNumber(loose) });
};

const RECORDINGS: readonly (readonly [readonly RequirementId[], 'cancel' | 'subscribe' | 'both'])[] = [
  [['cancel-recorded', 'cancel-ended'], 'cancel'],
  [['subscribe-recorded', 'subscribe-ended'], 'subscribe'],
  [['cancel-recorded', 'cancel-ended', 'subscribe-recorded', 'subscribe-ended'], 'both'],
];

/** Which one recording would tie the most loose ends. It only promises what the report itself says. */
export const sayHint = ({ sections }: Assessment): string => {
  const loose = sections.filter(({ verdict }) => verdict === 'loose-end');
  const ties = RECORDINGS.map(([recordings, id]) => ({
    id,
    tied: loose.filter(({ missing }) => missing.length > 0 && missing.every((need) => recordings.includes(need)))
      .length,
  }));
  const best = ties.reduce((most, option) => (option.tied > most.tied ? option : most));
  if (best.tied === 0) return say('book.hint.none');
  return say(`book.hint.${best.id}`, {
    tied: sayNumber(best.tied).toLowerCase(),
    loose: sayNumber(loose.length).toLowerCase(),
  });
};
