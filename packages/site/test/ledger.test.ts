import type { Assessment, RequirementId, Section } from '@straight-audit/core';
import { describe, expect, test } from 'vitest';
import { assessMadeUp, journeyWith } from '../scenes/journeys.ts';
import { countOf, sayCount, sayHint, toRows } from '../src/ledger/rows.ts';

const made = (scripts: number) => assessMadeUp(journeyWith(scripts).observations, scripts);
const loose = (...needs: RequirementId[][]): Assessment => ({
  ...made(2),
  sections: needs.map((missing, index) => ({
    pattern: made(2).sections[index]?.pattern ?? 'nagging',
    verdict: 'loose-end',
    findings: [],
    missing,
  })),
});

describe('ledger rows', () => {
  test('lists all thirteen patterns, found first and loose ends last', () => {
    const rows = toRows(made(2));
    expect(rows).toHaveLength(13);
    expect(rows.slice(0, 3).map(({ verdict }) => verdict)).toEqual(['found', 'found', 'needs-eyes']);
    expect(rows.slice(-4).every(({ verdict }) => verdict === 'loose-end')).toBe(true);
    expect(rows.every(({ says }) => says.length > 5)).toBe(true);
    expect(countOf(rows, 'all')).toBe(13);
    expect(countOf(rows, 'found')).toBe(2);
    expect(sayCount(rows)).toBe('Nine tested. Four loose ends.');
  });

  test('a loose end says what would test it, never that it passed', () => {
    const says = toRows(made(2)).filter(({ verdict }) => verdict === 'loose-end');
    expect(says.map((row) => row.says)).toContain('Record a cancellation to test this.');
  });

  test('says how many more findings a pattern has', () => {
    const drip = toRows(made(5)).find(({ pattern }) => pattern === 'drip-pricing');
    expect(drip?.says).toMatch(/And two more\.$/);
  });

  test('a finding that is missing from the list leaves its row empty instead of breaking', () => {
    expect(toRows({ ...made(1), findings: [] })[0]?.says).toBe('');
  });

  test('counts one loose end as one', () => {
    const [first, ...rest] = toRows(made(2)).filter(({ verdict }) => verdict === 'loose-end');
    const straight = rest.map((row) => ({ ...row, verdict: 'straight' as const }));
    expect(sayCount(first ? [first, ...straight] : [])).toBe('Three tested. One loose end.');
  });

  test('the hint promises only what the sections say', () => {
    expect(sayHint(made(2))).toBe(
      'Record a subscription and its cancellation, and two of the four loose ends are tied.',
    );
    expect(sayHint(loose(['cancel-recorded'], ['cancel-recorded'], ['person-needed'], ['person-needed']))).toBe(
      'Record one cancellation and two of the four loose ends are tied.',
    );
    expect(sayHint(loose(['subscribe-recorded'], ['person-needed']))).toBe(
      'Record one subscription and one of the two loose ends are tied.',
    );
    expect(sayHint(loose(['person-needed'], []))).toBe('A loose end is not a pass. Each one says what would test it.');
  });

  test('a pattern without its own words for straight still has a sentence', () => {
    const section: Section = { pattern: 'bait-and-switch', verdict: 'straight', findings: [], missing: [] };
    expect(toRows({ ...made(2), sections: [section] })[0]?.says).toBe('Nothing found for this on this journey.');
  });
});
