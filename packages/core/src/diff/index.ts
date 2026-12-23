import { CHANGES, type Change, PATTERNS, type PackData } from '../contract/index.ts';
import { assess } from '../detectors/index.ts';
import { openPack } from '../pack/index.ts';
import { billChanges } from './bills.ts';
import { findingChanges, type Side } from './findings.ts';
import { prominenceChanges } from './prominence.ts';
import { timerChanges } from './timers.ts';

/** A pack that was sealed without an assessment is assessed now, from the same records. */
const sideOf = (pack: PackData): Side => {
  const { dossier, assessment } = openPack(pack);
  return { dossier, assessment: assessment ?? assess(dossier) };
};

const inOrder = (left: Change, right: Change): number =>
  PATTERNS.indexOf(left.pattern) - PATTERNS.indexOf(right.pattern) ||
  CHANGES.indexOf(left.kind) - CHANGES.indexOf(right.kind);

/**
 * What is different between two packs of the same shop, by pattern and then by kind. Only a Found that was
 * not there before has `breaks` set.
 */
export const diffPacks = (before: PackData, after: PackData): Change[] => {
  const [then, now] = [sideOf(before), sideOf(after)];
  return [
    ...billChanges(then.assessment.ledger, now.assessment.ledger),
    ...timerChanges(then.dossier, now.dossier),
    ...prominenceChanges(then.dossier, now.dossier),
    ...findingChanges(then, now),
  ].sort(inOrder);
};
