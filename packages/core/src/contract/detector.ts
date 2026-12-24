import type { Finding, Ledger, RequirementId } from './assessment.ts';
import { type Answer, type Journey, PURPOSES } from './journey.ts';
import type { PatternId } from './patterns.ts';

/** Everything recorded for one audit: at most one journey of each purpose. */
export interface Dossier {
  readonly purchase?: Journey;
  readonly subscribe?: Journey;
  readonly cancel?: Journey;
  readonly answers: readonly Answer[];
}

/** The journeys there are, always in the same order. */
export const journeysOf = (dossier: Omit<Dossier, 'answers'>): Journey[] =>
  PURPOSES.map((purpose) => dossier[purpose]).filter((journey) => journey !== undefined);

/** A dossier with its ledger already worked out, so no detector works it out again. */
export interface Evidence extends Dossier {
  readonly ledger: Ledger | null;
}

export interface Detector {
  readonly pattern: PatternId;
  /** If any of these is unmet the verdict is a loose end, whatever `run` returns nothing about. */
  readonly requires: readonly RequirementId[];
  /** Copy key of the question to ask when only a person can settle it. */
  readonly question?: string;
  readonly run: (evidence: Evidence) => Finding[];
}

/** Refs in a subscribe or cancel journey carry its name; the purchase journey is the plain case. */
export const refIn = (purpose: Journey['purpose'], id: string) => (purpose === 'purchase' ? id : `${purpose}:${id}`);
