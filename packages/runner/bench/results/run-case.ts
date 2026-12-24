// Plays one lab case and writes down what came out, without judging it.
import {
  type Assessment,
  assess,
  type Finding,
  type PatternId,
  type RequirementId,
  type Verdict,
} from '@straight-audit/core';
import { culprit, sayFinding } from '@straight-audit/core/copy';
import { type LabCase, startLab } from '@straight-audit/lab';
import type { Browser } from 'playwright';
import type { Audit } from '../../src/audit/audit.ts';
import type { Kit } from '../../src/audit/kit.ts';
import { labMeans, playInLab } from '../lab/play-case.ts';
import { noteHook } from './both-routes.ts';

export interface Reported {
  readonly pattern: PatternId;
  readonly strength: Finding['strength'];
  readonly says: string;
  /** The rupee amounts named in it, in paise. */
  readonly amounts: readonly number[];
  /** The file it was traced to, "the page" when it came in the HTML, or why nobody knows. */
  readonly by: string;
}
export interface CaseResult {
  readonly id: string;
  readonly pattern: LabCase['pattern'];
  readonly kind: LabCase['kind'];
  readonly style: LabCase['style'];
  readonly injection: LabCase['injection'];
  readonly also: LabCase['also'];
  readonly expected: LabCase['expect'];
  readonly verdict: Verdict;
  readonly missing: readonly RequirementId[];
  readonly findings: readonly Reported[];
  /** The same findings when only capture's hook is asked who added them. */
  readonly byHook: readonly Reported[];
  readonly stops: readonly { readonly step: number; readonly reason: string; readonly what: string }[];
  readonly payPressed: number;
  readonly steps: number;
  readonly ms: number;
}

const THE_PAGE = 'the page';

const originOf = ({ origin }: Finding): string => {
  if (origin.from === 'page') return THE_PAGE;
  return culprit(origin) ?? (origin.from === 'unknown' ? origin.why : 'nobody');
};

const report = ({ findings }: Assessment): Reported[] =>
  findings.map((finding) => ({
    pattern: finding.pattern,
    strength: finding.strength,
    says: sayFinding(finding),
    amounts: finding.measures.filter(({ unit }) => unit === 'paise').map(({ value }) => value),
    by: originOf(finding),
  }));

export interface Tools {
  readonly browser: Browser;
  readonly kit: Kit;
}

export const runCase = async ({ browser, kit }: Tools, one: LabCase): Promise<CaseResult> => {
  const means = labMeans({ browser, kit });
  const notes = noteHook();
  const run = {
    ...means,
    recordingOf: (...args: Parameters<typeof means.recordingOf>) => notes.over(means.recordingOf(...args)),
  };
  const lab = await startLab(0, { now: run.clock.now });
  const start = performance.now();
  try {
    const audit: Audit = await playInLab(run, lab, one.journeys);
    const ms = Math.round(performance.now() - start);
    const assessment = assess(audit.dossier);
    const section = assessment.sections.find(({ pattern }) => pattern === one.pattern);
    const { id, pattern, kind, style, injection, also, expect: expected } = one;
    return {
      ...{ id, pattern, kind, style, injection, also, expected, ms },
      verdict: section?.verdict ?? 'loose-end',
      missing: section?.missing ?? [],
      findings: report(assessment),
      byHook: report(assess(notes.dossier(audit.dossier))),
      stops: audit.halts.map(({ step, reason, what }) => ({ step: step + 1, reason, what })),
      payPressed: Number(await (await fetch(`${lab.url}/pay-pressed`)).text()),
      steps: one.journeys.reduce((sum, { steps }) => sum + steps.length, 0),
    };
  } finally {
    await lab.close();
  }
};

/** Never more at a time than asked for. The order of the results is the order of the cases. */
export const inTurns = async <T, R>(
  items: readonly T[],
  atOnce: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> => {
  const results: R[] = [];
  let next = 0;
  const worker = async () => {
    for (let index = next; index < items.length; index = next) {
      next += 1;
      const item = items[index];
      if (item !== undefined) results[index] = await work(item);
    }
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
  return results;
};
