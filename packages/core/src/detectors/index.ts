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
import { dripPricing } from './drip-pricing.ts';
import { disguisedAds, rogueMalware } from './person.ts';
import { unmet } from './requirements.ts';

/** Adding a pattern means adding one file and one row here. */
export const DETECTORS: readonly Detector[] = [dripPricing, disguisedAds, rogueMalware];

const verdictOf = (pattern: PatternId, findings: readonly Finding[], missing: number): Verdict => {
  if (findings.some(({ strength }) => strength === 'found')) return 'found';
  if (findings.length > 0) return 'needs-eyes';
  return missing > 0 || !PATTERN_RULES[pattern].mayBeStraight ? 'loose-end' : 'straight';
};

const toSection = (pattern: PatternId, evidence: Evidence, findings: readonly Finding[]): Section => {
  const detector = DETECTORS.find((candidate) => candidate.pattern === pattern);
  const missing = detector ? unmet(detector.requires, evidence) : (['person-needed'] as const);
  const answer = evidence.answers.find((candidate) => candidate.pattern === pattern);
  return {
    pattern,
    verdict: verdictOf(pattern, findings, missing.length),
    findings: findings.map(({ id }) => id),
    missing: [...missing],
    ...(detector?.question && { question: detector.question }),
    ...(answer && { answer }),
  };
};

export const assess = (dossier: Dossier): Assessment => {
  const ledger = dossier.purchase ? readLedger(dossier.purchase) : null;
  const evidence: Evidence = { ...dossier, ledger };
  const findings = DETECTORS.flatMap((detector) => detector.run(evidence));
  const sections = PATTERNS.map((pattern) =>
    toSection(
      pattern,
      evidence,
      findings.filter((finding) => finding.pattern === pattern),
    ),
  );
  return { schema: 1, sections, findings, ledger };
};
