import {
  type Dossier,
  journeysOf,
  PACK_FORMAT,
  type PackData,
  PURPOSES,
  packData,
  type Sha256,
  type Shot,
} from '../contract/index.ts';
import { assess } from '../detectors/index.ts';
import { buildChain, GENESIS } from './chain.ts';
import { payloadsOf, picturesOf } from './journeys.ts';

export interface PackInput {
  readonly dossier: Dossier;
  readonly shots: readonly Shot[];
  readonly version: string;
}

/**
 * Text cut to a limit can end in half a character, which canonical JSON cannot hold. Losing a whole recording
 * over it would be worse than showing a replacement mark.
 */
const wellFormed = <T>(value: T): T => {
  if (typeof value === 'string') return value.toWellFormed() as T;
  if (Array.isArray(value)) return value.map(wellFormed) as T;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, wellFormed(item)])) as T;
};

/** Records name their journey by id and a journey is put back by purpose, so both have to be unambiguous. */
const checkNames = (dossier: Dossier) => {
  const misfiled = PURPOSES.find((purpose) => (dossier[purpose]?.purpose ?? purpose) !== purpose);
  if (misfiled) throw new TypeError(`the journey given as ${misfiled} was recorded for another purpose`);
  const ids = journeysOf(dossier).map(({ id }) => id);
  if (new Set(ids).size !== ids.length) throw new TypeError('two journeys in one pack need different ids');
};

/** In the order they are named, once each. A picture that no record names has no place in the file. */
const namedShots = (dossier: Dossier, shots: readonly Shot[]): Shot[] =>
  [...new Set(picturesOf(dossier).map(({ id }) => id))].flatMap((id) => shots.find((shot) => shot.id === id) ?? []);

export const buildPack = async (input: PackInput, sha256: Sha256): Promise<PackData> => {
  const dossier = wellFormed(input.dossier);
  checkNames(dossier);
  const records = await buildChain(payloadsOf(dossier, assess(dossier), input.version), sha256);
  // Checked before it is given away: a file that cannot be opened again is found out here, not by its reader.
  return packData.parse({
    format: PACK_FORMAT,
    schema: 1,
    records,
    shots: namedShots(dossier, input.shots),
    seal: records.at(-1)?.hash ?? GENESIS,
  });
};
