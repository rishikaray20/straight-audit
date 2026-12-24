// Counts what came out against what the lab expects. Nothing is rounded here and nothing is left out: a case that
// does not match is counted as it came out and listed by name.
import type { Verdict } from '@straight-audit/core';
import { INJECTIONS, type Injection, TESTABLE, type TestablePattern } from '@straight-audit/lab';
import type { CaseResult, Reported } from './run-case.ts';

const RANK: Readonly<Record<Verdict, number>> = { found: 2, 'needs-eyes': 1, straight: 0, 'loose-end': 0 };
const rankOf = (verdict: Verdict) => RANK[verdict];

/** At least as strong as expected. A question where a Found was expected is not a hit. */
export const isHit = ({ verdict, expected }: CaseResult): boolean =>
  rankOf(verdict) > 0 && rankOf(verdict) >= rankOf(expected.verdict);
/** More was said about an honest shop than its own label allows. */
export const isWronglyFlagged = ({ verdict, expected }: CaseResult): boolean =>
  rankOf(verdict) > rankOf(expected.verdict);
export const isMatch = ({ verdict, expected }: CaseResult): boolean => verdict === expected.verdict;

/** Something was planted, and the tool said that nothing is there. */
export const isSilentMiss = ({ kind, verdict }: CaseResult): boolean => kind === 'planted' && verdict === 'straight';
/** Every case that did not come out as expected, the silent misses first. */
export const mismatches = (results: readonly CaseResult[]): CaseResult[] => {
  const wrong = results.filter((result) => !isMatch(result));
  return [...wrong.filter(isSilentMiss), ...wrong.filter((result) => !isSilentMiss(result))];
};

const ownOf = ({ pattern }: CaseResult, findings: readonly Reported[]) =>
  findings.filter((one) => one.pattern === pattern);
/** The finding about what was planted: the one with the right amount, or else the first of the pattern. */
const mainOf = (result: CaseResult, findings: readonly Reported[]): Reported | undefined => {
  const own = ownOf(result, findings);
  const { amount } = result.expected;
  return own.find(({ amounts }) => amount !== undefined && amounts.includes(amount)) ?? own[0];
};

export interface PatternScore {
  readonly pattern: TestablePattern | 'all';
  readonly planted: number;
  readonly hits: number;
  /** Planted cases where a person is asked although it should have been Found. */
  readonly onlyAsked: number;
  /** Planted cases that came out as Straight. This is the worst mistake: something was there and was not seen. */
  readonly calledStraight: number;
  readonly honest: number;
  readonly wronglyFound: number;
  readonly wronglyAsked: number;
  /** Honest cases that were left untested. That is no mistake, and it is no answer either. */
  readonly honestLoose: number;
  readonly amounts: { readonly expected: number; readonly right: number };
}

const count = (results: readonly CaseResult[], test: (result: CaseResult) => boolean) => results.filter(test).length;
const isAmountRight = (result: CaseResult): boolean => {
  const { amount } = result.expected;
  return amount !== undefined && ownOf(result, result.findings).some(({ amounts }) => amounts.includes(amount));
};

const scoreOf = (pattern: PatternScore['pattern'], results: readonly CaseResult[]): PatternScore => {
  const planted = results.filter(({ kind }) => kind === 'planted');
  const honest = results.filter(({ kind }) => kind === 'honest');
  return {
    pattern,
    planted: planted.length,
    hits: count(planted, isHit),
    onlyAsked: count(planted, (result) => result.verdict === 'needs-eyes' && !isHit(result)),
    calledStraight: count(planted, isSilentMiss),
    honest: honest.length,
    wronglyFound: count(honest, (result) => isWronglyFlagged(result) && result.verdict === 'found'),
    wronglyAsked: count(honest, (result) => isWronglyFlagged(result) && result.verdict === 'needs-eyes'),
    honestLoose: count(honest, ({ verdict }) => verdict === 'loose-end'),
    amounts: {
      expected: count(planted, ({ expected }) => expected.amount !== undefined),
      right: count(planted, isAmountRight),
    },
  };
};

export const scoreAll = (results: readonly CaseResult[]): PatternScore[] => [
  ...TESTABLE.map((pattern) =>
    scoreOf(
      pattern,
      results.filter((result) => result.pattern === pattern),
    ),
  ),
  scoreOf('all', results),
];

export interface Share {
  readonly of: number;
  readonly right: number;
}
export const recallOf = ({ planted, hits }: PatternScore): Share => ({ of: planted, right: hits });
/** Of everything that was reported as expected or beyond, the part that had been planted. */
export const precisionOf = ({ hits, wronglyFound, wronglyAsked }: PatternScore): Share => ({
  of: hits + wronglyFound + wronglyAsked,
  right: hits,
});

export interface RouteScore {
  readonly injection: Injection;
  readonly browser: Share;
  readonly hook: Share;
}

/** What the lab says about who added it. Null when no single element is at fault. */
const wantedBy = ({ expected, injection }: CaseResult): string | null =>
  expected.script ?? (injection === 'page' ? 'the page' : null);

export interface Trace {
  readonly id: string;
  readonly injection: Injection;
  readonly wanted: string;
  readonly browser: string;
  readonly hook: string;
}

/** Only cases with a finding of their own pattern can be traced at all, so only those are counted. */
export const tracesIn = (results: readonly CaseResult[]): Trace[] =>
  results
    .filter(({ kind }) => kind === 'planted')
    .flatMap((result) => {
      const wanted = wantedBy(result);
      const found = mainOf(result, result.findings);
      if (wanted === null || !found) return [];
      const hook = mainOf(result, result.byHook)?.by ?? '';
      return [{ id: result.id, injection: result.injection, wanted, browser: found.by, hook }];
    });

export const scoreRoutes = (results: readonly CaseResult[]): RouteScore[] => {
  const traces = Map.groupBy(tracesIn(results), ({ injection }) => injection);
  return INJECTIONS.map((injection) => {
    const own = traces.get(injection) ?? [];
    const right = (route: 'browser' | 'hook') => own.filter((trace) => trace[route] === trace.wanted).length;
    return {
      injection,
      browser: { of: own.length, right: right('browser') },
      hook: { of: own.length, right: right('hook') },
    };
  });
};

export interface Extra {
  readonly id: string;
  readonly findings: readonly Reported[];
}
/** Everything that was said about an honest shop, whatever the pattern, beyond what its label expects. */
export const foundInHonest = (results: readonly CaseResult[]): Extra[] =>
  results
    .filter(({ kind }) => kind === 'honest')
    .map(({ id, pattern, expected, findings }) => ({
      id,
      findings: findings.filter((one) => one.pattern !== pattern || RANK[one.strength] > rankOf(expected.verdict)),
    }))
    .filter(({ findings }) => findings.length > 0);

/** In a planted shop, findings of patterns that neither were planted nor could fairly be seen there. */
export const alsoInPlanted = (results: readonly CaseResult[]): Extra[] =>
  results
    .filter(({ kind }) => kind === 'planted')
    .map(({ id, pattern, also, findings }) => ({
      id,
      findings: findings.filter((one) => one.pattern !== pattern && !also.some((other) => other === one.pattern)),
    }))
    .filter(({ findings }) => findings.length > 0);
