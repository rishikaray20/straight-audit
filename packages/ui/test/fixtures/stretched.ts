// Whole audits from a seed, some of them stretched: prices in crores, sixty steps, a word that never breaks.
// The generator in core keeps to believable shops, and a view has to hold together for the others too.
import type { Dossier, Journey, Observation, Paise } from '@straight-audit/core';
import { type RandomAudit, randomAudit, seeded } from '../../../core/test/fixtures/random.ts';

const LONG_SITE = `https://${'very-long-'.repeat(12)}.example.com`;
const LONG_WORD = 'W'.repeat(300);
const MOST_STEPS = 60;

const times = (amount: Paise, factor: number) => (amount * factor) as Paise;

const dearer = (seen: Observation, factor: number): Observation => ({
  ...seen,
  ...(seen.offer && { offer: { ...seen.offer, price: times(seen.offer.price, factor) } }),
  rows: seen.rows.map((row) => ({ ...row, amount: times(row.amount, factor) })),
});

const wordier = (seen: Observation): Observation => ({
  ...seen,
  rows: seen.rows.map((row, index) => (index === 0 ? { ...row, label: LONG_WORD } : row)),
  controls: seen.controls.map((control) => ({ ...control, text: LONG_WORD })),
});

/** The same steps again under new names, which every record inside a step carries too. */
const longer = (observations: readonly Observation[]): Observation[] =>
  Array.from({ length: MOST_STEPS }, (_, seq) => observations[seq % observations.length])
    .filter((seen) => seen !== undefined)
    .map((seen, seq) => ({
      ...(JSON.parse(JSON.stringify(seen).replaceAll(`"${seen.id}.`, `"o${seq + 1}.`)) as Observation),
      id: `o${seq + 1}`,
      seq,
    }));

const stretch = (journey: Journey, seed: number): Journey => {
  const chance = seeded(seed ^ 0x57e7);
  const factor = chance.pick([1, 1, 100, 2500]);
  const isWordy = chance.odds(20);
  const priced = journey.observations.map((seen) => dearer(isWordy ? wordier(seen) : seen, factor));
  const observations = chance.odds(5) ? [] : chance.odds(5) ? longer(priced) : priced;
  return {
    ...journey,
    ...(chance.odds(50) && { site: LONG_SITE }),
    observations,
    finished: journey.finished && { ...journey.finished, observations: observations.length },
  };
};

export const stretchedAudit = (seed: number): RandomAudit => {
  const { dossier, shots } = randomAudit(seed);
  const { purchase, ...others } = dossier;
  const isLeftOut = !purchase || seeded(seed).odds(5);
  const stretched: Dossier = isLeftOut ? others : { ...others, purchase: stretch(purchase, seed) };
  return { dossier: stretched, shots };
};
