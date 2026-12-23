import {
  type Assessment,
  type Detector,
  type Dossier,
  type Evidence,
  type Finding,
  PATTERN_RULES,
  PATTERNS,
  type PatternId,
  type Section,
  type Verdict,
} from '../contract/index.ts';
import { readLedger } from '../ledger/index.ts';
import { DETECTORS } from './registry.ts';
import { unmet } from './requirements.ts';

const verdictOf = (pattern: PatternId, findings: readonly Finding[], missing: number): Verdict => {
  if (findings.some(({ strength }) => strength === 'found')) return 'found';
  if (findings.length > 0) return 'needs-eyes';
  return missing > 0 || !PATTERN_RULES[pattern].mayBeStraight ? 'loose-end' : 'straight';
};

/** A detector may always have a question, or one finding may turn on something only the merchant knows. */
const questionOf = (detector: Detector | undefined, findings: readonly Finding[]) =>
  detector?.question ?? findings.find(({ check }) => check.startsWith('question.'))?.check;

const toSection = (pattern: PatternId, evidence: Evidence, findings: readonly Finding[]): Section => {
  const detector = DETECTORS.find((candidate) => candidate.pattern === pattern);
  const missing = unmet(detector?.requires ?? ['person-needed'], evidence);
  const question = questionOf(detector, findings);
  const answer = evidence.answers.findLast((candidate) => candidate.pattern === pattern);
  return {
    pattern,
    verdict: verdictOf(pattern, findings, missing.length),
    findings: findings.map(({ id }) => id),
    missing,
    ...(question && { question }),
    ...(answer && { answer }),
  };
};

/** Adds the ledger, which every detector reads and none works out again. */
export const evidenceOf = (dossier: Dossier): Evidence => ({
  ...dossier,
  ledger: dossier.purchase ? readLedger(dossier.purchase) : null,
});

export const assess = (dossier: Dossier): Assessment => {
  const evidence = evidenceOf(dossier);
  const findings = DETECTORS.flatMap((detector) => detector.run(evidence));
  const sections = PATTERNS.map((pattern) =>
    toSection(
      pattern,
      evidence,
      findings.filter((finding) => finding.pattern === pattern),
    ),
  );
  return { schema: 1, sections, findings, ledger: evidence.ledger };
};
