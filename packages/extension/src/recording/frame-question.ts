// Which frame of another company to ask about, if any. Nobody is asked twice, and nobody is asked about a
// video that came with a product page.
import { type Observation, THRESHOLDS } from '@straight-audit/core';
import type { Recording } from './state.ts';

export const frameToAsk = (
  { frames, stage }: Observation,
  { origins, refused }: Pick<Recording, 'origins' | 'refused'>,
  early: readonly string[],
): string | null =>
  frames.find(
    ({ origin, covers, readable }) =>
      !readable &&
      covers >= THRESHOLDS.frameShare &&
      /^https?:/.test(origin) &&
      !origins.includes(origin) &&
      !refused.includes(origin) &&
      (stage !== 'product' || !early.includes(origin)),
  )?.origin ?? null;
