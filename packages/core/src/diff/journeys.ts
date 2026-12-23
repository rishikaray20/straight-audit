import { type Dossier, type Journey, refIn } from '../contract/index.ts';

export const journeysOf = ({ purchase, subscribe, cancel }: Dossier): readonly Journey[] =>
  [purchase, subscribe, cancel].filter((journey) => journey !== undefined);

/** Every observation of a dossier with a way to name its parts across journeys. */
export const observationsOf = (dossier: Dossier) =>
  journeysOf(dossier).flatMap((journey) =>
    journey.observations.map((seen) => ({
      seen,
      ref: (id: string) => refIn(journey.purpose, id),
      at: journey.purpose,
    })),
  );

/** Keeps the first value for each key, because the first look at something is the fairest one. */
export const firstOf = <T>(entries: readonly (readonly [string, T])[]): ReadonlyMap<string, T> => {
  const first = new Map<string, T>();
  for (const [key, value] of entries) if (!first.has(key)) first.set(key, value);
  return first;
};
