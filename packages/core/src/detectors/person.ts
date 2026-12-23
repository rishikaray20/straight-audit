import type { Detector } from '../contract/index.ts';

/** Patterns a shop checkout cannot test. They are asked about, never passed. */
const askAbout = (pattern: 'disguised-ads' | 'rogue-malware'): Detector => ({
  pattern,
  requires: ['person-needed'],
  question: `question.${pattern}`,
  run: () => [],
});

export const disguisedAds = askAbout('disguised-ads');
export const rogueMalware = askAbout('rogue-malware');
