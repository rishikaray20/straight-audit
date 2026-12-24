// An assessment made up from any journeys: every kind of sentence, on any record, as often as chance has it.
// The detectors would never say some of these things. A view must still draw them.
import {
  type Assessment,
  assess,
  type Dossier,
  type Finding,
  type Measure,
  PATTERNS,
  type PatternId,
  REQUIREMENTS,
  refIn,
  type Section,
} from '@straight-audit/core';
import { type CopyKey, en } from '@straight-audit/core/copy';
import { type Chance, seeded } from '../../../core/test/fixtures/random.ts';

const SENTENCES = Object.keys(en).filter((key) => key.startsWith('finding.') && !key.endsWith('.check'));
const WORDS = ['Platform fee', 'W'.repeat(300), '<b>bold</b>', 'No, I like stains', 'a b c'] as const;
const PURPOSES = ['purchase', 'subscribe', 'cancel'] as const;

interface Place {
  readonly at: string;
  readonly records: readonly string[];
}

/** Every step, and every reading of a timer: a finding lies at a reading when no step was recorded. */
const placesIn = (dossier: Dossier): Place[] =>
  PURPOSES.flatMap((purpose) => {
    const { observations = [], timerReadings = [] } = dossier[purpose] ?? {};
    return [
      ...observations.map(({ id, rows, controls }) => ({
        at: refIn(purpose, id),
        records: [...controls, ...rows].map((record) => refIn(purpose, record.id)),
      })),
      ...timerReadings.map(({ id }) => ({ at: refIn(purpose, id), records: [refIn(purpose, id)] })),
    ];
  });

const holesIn = (say: string) => [...(en[say as CopyKey] ?? '').matchAll(/\{(\w+)\}/g)].map(([, name = '']) => name);
const MONEY = ['amount', 'remainder', 'before', 'after'];

const measureFrom = (chance: Chance, name: string): Measure => ({
  name,
  unit: 'paise',
  value: chance.whole(-500, chance.pick([9_900, 129_999_900, 9_999_999_999])),
  how: name === 'remainder' ? 'remainder' : 'amount',
  from: [],
});

const findingFrom = (chance: Chance, index: number, { at, records }: Place): Finding => {
  const say = SENTENCES[chance.whole(0, SENTENCES.length - 1)] ?? 'finding.drip.fee';
  const holes = holesIn(say);
  return {
    id: `f-${index}`,
    pattern: PATTERNS[chance.whole(0, PATTERNS.length - 1)] ?? 'nagging',
    strength: chance.pick(['found', 'needs-eyes']),
    say,
    check: `${say}.check` in en ? `${say}.check` : 'finding.interference.check',
    words: Object.fromEntries(
      holes.filter((name) => !MONEY.includes(name)).map((name) => [name, chance.pick(WORDS)] as const),
    ),
    measures: holes.filter((name) => MONEY.includes(name)).map((name) => measureFrom(chance, name)),
    records: records.slice(0, chance.whole(0, 5)),
    at,
    origin: chance.odds(30)
      ? { from: 'page', block: 'b'.repeat(200) }
      : {
          from: 'script',
          chain: Array.from({ length: chance.whole(1, 12) }, () => ({
            url: `https://cdn.example.com/${'p'.repeat(chance.whole(1, 500))}`,
            name: chance.pick(['fees.js', 'n'.repeat(120)]),
            library: chance.odds(50),
          })),
        },
  };
};

const sectionFrom = (chance: Chance, pattern: PatternId, findings: readonly Finding[], dossier: Dossier): Section => {
  const own = findings.filter((finding) => finding.pattern === pattern);
  const isFound = own.some(({ strength }) => strength === 'found');
  const isLoose = own.length === 0 && chance.odds(50);
  const answer = dossier.answers.find((candidate) => candidate.pattern === pattern);
  const seen = isFound ? 'found' : 'needs-eyes';
  return {
    pattern,
    verdict: own.length > 0 ? seen : isLoose ? 'loose-end' : 'straight',
    findings: own.map(({ id }) => id),
    missing: isLoose ? REQUIREMENTS.slice(0, chance.whole(1, REQUIREMENTS.length)) : [],
    ...(chance.odds(30) && { question: 'question.false-urgency' }),
    ...(answer && { answer }),
  };
};

export const wildAssessment = (dossier: Dossier, seed: number): Assessment => {
  const chance = seeded(seed + 1000);
  const places = placesIn(dossier);
  const count = places.length === 0 ? 0 : chance.pick([0, 1, 3, 6, 20]);
  const findings = Array.from({ length: count }, (_, index) => index).flatMap((index) => {
    const place = places[chance.whole(0, places.length - 1)];
    return place ? [findingFrom(chance, index, place)] : [];
  });
  return {
    ...assess(dossier),
    findings,
    sections: PATTERNS.map((pattern) => sectionFrom(chance, pattern, findings, dossier)),
  };
};
