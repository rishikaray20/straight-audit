// The thirteen patterns of Annexure 1 to the Guidelines for Prevention and Regulation of Dark Patterns, 2023,
// in the order of that annexure. See docs/legal/SOURCES.md.

export const PATTERNS = [
  'false-urgency',
  'basket-sneaking',
  'confirm-shaming',
  'forced-action',
  'subscription-trap',
  'interface-interference',
  'bait-and-switch',
  'drip-pricing',
  'disguised-ads',
  'nagging',
  'trick-question',
  'saas-billing',
  'rogue-malware',
] as const;
export type PatternId = (typeof PATTERNS)[number];

export const VERDICTS = ['found', 'needs-eyes', 'straight', 'loose-end'] as const;
export type Verdict = (typeof VERDICTS)[number];

interface PatternRule {
  /** The strongest verdict the tool may give without a person. */
  readonly strongest: 'found' | 'needs-eyes' | 'loose-end';
  /** False when an absence of findings must still be shown as a question, never as Straight. */
  readonly mayBeStraight: boolean;
}

export const PATTERN_RULES: Readonly<Record<PatternId, PatternRule>> = {
  'false-urgency': { strongest: 'found', mayBeStraight: true },
  'basket-sneaking': { strongest: 'found', mayBeStraight: true },
  'confirm-shaming': { strongest: 'needs-eyes', mayBeStraight: true },
  'forced-action': { strongest: 'needs-eyes', mayBeStraight: true },
  'subscription-trap': { strongest: 'needs-eyes', mayBeStraight: true },
  'interface-interference': { strongest: 'found', mayBeStraight: true },
  'bait-and-switch': { strongest: 'found', mayBeStraight: false },
  'drip-pricing': { strongest: 'found', mayBeStraight: true },
  'disguised-ads': { strongest: 'loose-end', mayBeStraight: false },
  nagging: { strongest: 'found', mayBeStraight: true },
  'trick-question': { strongest: 'needs-eyes', mayBeStraight: true },
  'saas-billing': { strongest: 'needs-eyes', mayBeStraight: true },
  'rogue-malware': { strongest: 'loose-end', mayBeStraight: false },
};
