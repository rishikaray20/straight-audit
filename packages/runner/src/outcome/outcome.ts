// What a replay came to, as data. The terminal, the JSON output and the Action all print this and nothing else.
import {
  assess,
  type Change,
  diffPacks,
  type Finding,
  type PackData,
  type PatternId,
  type RequirementId,
  type Stage,
  type Verdict,
} from '@straight-audit/core';
import { sayChange, sayCheck, sayFinding, sayOrigin } from '@straight-audit/core/copy';
import type { Audit, Halt } from '../audit/audit.ts';
import { EXIT, type Exit } from '../cli/exit.ts';
import type { Plan } from '../cli/files.ts';

export interface Told {
  readonly pattern: PatternId;
  readonly says: string;
  readonly check: string;
  readonly origin: string;
}
export interface JourneyTold {
  readonly purpose: Halt['purpose'];
  readonly steps: number;
  readonly played: number;
  readonly byHand: readonly { readonly stage: Stage; readonly day: string }[];
}
export interface StopTold {
  readonly purpose: Halt['purpose'];
  /** Counted from 1, as a person would. */
  readonly step: number;
  readonly name: string;
  readonly reason: Halt['reason'];
  readonly what: string;
}
export interface Outcome {
  readonly exit: Exit;
  readonly site: string;
  readonly seal: string;
  readonly journeys: readonly JourneyTold[];
  readonly stops: readonly StopTold[];
  readonly sections: readonly {
    readonly pattern: PatternId;
    readonly verdict: Verdict;
    readonly missing: readonly RequirementId[];
  }[];
  /** Found, and not in the pack it is compared with. Without one, everything found is new. */
  readonly fresh: readonly Told[];
  readonly known: readonly Told[];
  readonly look: readonly Told[];
  /** Null when there was no pack to compare with. */
  readonly changes: readonly { readonly pattern: PatternId; readonly says: string; readonly breaks: boolean }[] | null;
  readonly timers: { readonly tried: number; readonly earlier: number };
}

const tell = (finding: Finding): Told => ({
  pattern: finding.pattern,
  says: sayFinding(finding),
  check: sayCheck(finding),
  origin: sayOrigin(finding.origin),
});

const nameOf = ({ script, step }: Halt): string => {
  const at = script.steps[step];
  if (!at) return '';
  return at.do === 'open' ? at.path : at.target.name || at.target.text || at.target.css;
};

const exitOf = (isNew: boolean, halts: readonly Halt[]): Exit => {
  if (isNew) return EXIT.somethingNew;
  return halts.length > 0 ? EXIT.notFinished : EXIT.nothingNew;
};

/** The diff names a new Found by the step it is shown at and by its label. */
const isFresh = ({ pattern, at, words }: Finding, changes: readonly Change[] | null): boolean =>
  changes === null ||
  changes.some(
    (change) =>
      change.breaks &&
      change.pattern === pattern &&
      change.afterRef === at &&
      (words.label === undefined || words.label === change.label),
  );

export interface Facts {
  readonly audit: Audit;
  readonly plan: Plan;
  readonly pack: PackData;
  readonly before: PackData | null;
}

export const outcomeOf = ({ audit, plan, pack, before }: Facts): Outcome => {
  const { sections, findings } = assess(audit.dossier);
  const changes = before && diffPacks(before, pack);
  const found = findings.filter(({ strength }) => strength === 'found');
  const readings = plan.scripts.flatMap(({ purpose }) => audit.dossier[purpose]?.timerReadings ?? []);
  const earlier = readings.filter(({ condition }) => condition === 'another-day').length;
  return {
    exit: exitOf(changes ? changes.some(({ breaks }) => breaks) : found.length > 0, audit.halts),
    site: plan.config.name ?? plan.scripts[0]?.site ?? '',
    seal: pack.seal,
    journeys: plan.scripts.map(({ purpose, steps, byHand = [] }) => ({
      ...{ purpose, steps: steps.length, byHand },
      played: audit.halts.find((halt) => halt.purpose === purpose)?.step ?? steps.length,
    })),
    stops: audit.halts.map((halt) => ({
      ...{ purpose: halt.purpose, step: halt.step + 1, name: nameOf(halt), reason: halt.reason, what: halt.what },
    })),
    sections: sections.map(({ pattern, verdict, missing }) => ({ pattern, verdict, missing })),
    fresh: found.filter((finding) => isFresh(finding, changes)).map(tell),
    known: found.filter((finding) => !isFresh(finding, changes)).map(tell),
    look: findings.filter(({ strength }) => strength === 'needs-eyes').map(tell),
    changes:
      changes?.map((change) => ({ pattern: change.pattern, says: sayChange(change), breaks: change.breaks })) ?? null,
    timers: { tried: readings.length - earlier, earlier },
  };
};
