import { describe, expect, test } from 'vitest';
import { isCopyKey } from '../../src/copy/index.ts';
import { defineDetector, quote } from '../../src/detectors/define.ts';
import {
  assess,
  assessment,
  DETECTORS,
  evidenceOf,
  finding,
  LIST_LIMIT,
  PATTERN_RULES,
  PATTERNS,
  RECORD_LIMIT,
  THRESHOLDS,
} from '../../src/index.ts';
import { PAGE } from '../fixtures/index.ts';
import { randomAudit } from '../fixtures/random.ts';
import { offer, purchaseWith } from './helpers.ts';

const STRENGTHS = ['loose-end', 'needs-eyes', 'found'];
const audits = Array.from({ length: 250 }, (_, seed) => randomAudit(seed).dossier);
/** Counted in work, not in time: a busy machine may take a while over it. */
const PATIENT = 60_000;

describe('the registry', () => {
  test('has one detector for each pattern, in the order of the annexure', () => {
    expect(DETECTORS.map(({ pattern }) => pattern)).toEqual(PATTERNS);
  });
  test('asks a question for each pattern that is never cleared', () => {
    for (const { pattern, question, requires } of DETECTORS) {
      expect(requires.length).toBeGreaterThan(0);
      if (question) expect(isCopyKey(question)).toBe(true);
      if (PATTERN_RULES[pattern].mayBeStraight) continue;
      expect(question).toBe(`question.${pattern}`);
      expect(requires).toContain('person-needed');
    }
  });
});

test('a finding never holds more records than a pack may carry', () => {
  const records = Array.from({ length: RECORD_LIMIT + 5 }, (_, index) => `o1.r${index + 1}`);
  const draft = {
    ...{ strength: 'found' as const, say: 'finding.drip.fee' as const, check: 'finding.drip.fee.check' as const },
    ...{ words: {}, measures: [], records, at: 'o1', origin: PAGE },
  };
  const long = defineDetector({ pattern: 'drip-pricing', requires: [], look: () => [draft] });
  const [found] = long.run(evidenceOf({ answers: [] }));
  expect(found?.records).toEqual(records.slice(0, RECORD_LIMIT));
  expect(() => finding.parse(found)).not.toThrow();
});

describe('no finding is stronger than its pattern allows', () => {
  test(
    'for any detector, over generated audits',
    () => {
      const strongest = new Map<string, number>();
      for (const dossier of audits) {
        const evidence = evidenceOf(dossier);
        for (const { pattern, run } of DETECTORS)
          for (const { strength } of run(evidence))
            strongest.set(pattern, Math.max(strongest.get(pattern) ?? 0, STRENGTHS.indexOf(strength)));
      }
      for (const pattern of PATTERNS)
        expect(strongest.get(pattern) ?? 0, pattern).toBe(STRENGTHS.indexOf(PATTERN_RULES[pattern].strongest));
    },
    PATIENT,
  );
});

describe('an assessment', () => {
  test(
    'always fits the contract, and says what is missing for a loose end and nothing for Straight',
    () => {
      for (const dossier of audits) {
        const { sections } = assessment.parse(assess(dossier));
        for (const { verdict, missing } of sections) {
          if (verdict === 'loose-end') expect(missing).not.toEqual([]);
          if (verdict === 'straight') expect(missing).toEqual([]);
        }
      }
    },
    PATIENT,
  );
  test('keeps the last answer to a question, and never calls it tested', () => {
    const answer = (text: string, hour: number) => ({
      pattern: 'disguised-ads',
      text,
      at: `2026-12-23T1${hour}:00:00.000Z`,
    });
    const { sections } = assess({ answers: [answer('No', 0), answer('Yes, all are marked', 1)] });
    expect(sections.find(({ pattern }) => pattern === 'disguised-ads')).toMatchObject({
      verdict: 'loose-end',
      answer: { text: 'Yes, all are marked' },
    });
  });
  test('stays within the contract for a page that makes a claim in every sentence', () => {
    const claims = Array.from({ length: LIST_LIMIT }, (_, index) => ({
      id: `o1.m${index + 1}`,
      kind: 'stock' as const,
      text: `${'abcdefghij'[index % 10]}${'klmnopqrst'[Math.floor(index / 10) % 10]}${'uvwx'[Math.floor(index / 100)]} is nearly gone`,
      origin: PAGE,
    }));
    const { findings } = assessment.parse(
      assess({ purchase: purchaseWith({ product: { offer, claims } }), answers: [] }),
    );
    expect(findings).toHaveLength(THRESHOLDS.findingsPerPattern);
    expect(THRESHOLDS.findingsPerPattern * PATTERNS.length).toBeLessThanOrEqual(LIST_LIMIT);
  });
  test('keeps what was found before what is only a question', () => {
    const draft = { check: 'finding.sneak.item.check' as const, measures: [], records: [], at: 'o1', origin: PAGE };
    const { run } = defineDetector({
      pattern: 'nagging',
      requires: [],
      look: () => [
        { ...draft, say: 'finding.urgency.claim', strength: 'needs-eyes', words: {} },
        { ...draft, say: 'finding.sneak.item', strength: 'found', words: {} },
      ],
    });
    expect(run({ answers: [], ledger: null }).map(({ id, strength }) => [id, strength])).toEqual([
      ['nagging-1', 'found'],
      ['nagging-2', 'needs-eyes'],
    ]);
  });
  test('cuts long words from a page, and never through the middle of a character', () => {
    const [even, odd] = ['', 'a'].map((start) => quote(start + '\u{1f9f5}'.repeat(200)));
    expect([even?.length, odd?.length]).toEqual([300, 299]);
    expect([even, odd].every((text) => text?.isWellFormed())).toBe(true);
    expect(quote('Only 2 left')).toBe('Only 2 left');
  });
});
