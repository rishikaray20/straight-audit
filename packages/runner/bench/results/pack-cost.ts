// What the analysis and the check of a pack cost, against parsing and hashing the same text.
import { renumber } from '@straight-audit/capture';
import {
  assess,
  buildPack,
  canonical,
  type Journey,
  journey,
  OBSERVATION_LIMIT,
  verifyPack,
} from '@straight-audit/core';
import { makeJourney } from '@straight-audit/core/fixtures';
import { randomJourney } from '../../../core/test/fixtures/random.ts';
import { sha256 } from '../../src/hash.ts';
import { type Compared, compare, WARM_UPS } from './timing.ts';

/** As long as a recording may get, put together from generated shops. Their pictures are left out. */
export const longJourney = (): Journey => {
  const pages = Array.from({ length: OBSERVATION_LIMIT }, (_, seed) => randomJourney(seed + 1).observations).flat();
  return makeJourney(
    pages.slice(0, OBSERVATION_LIMIT).map(({ shot: _, ...seen }, seq) => renumber(seen, seq)),
    { id: 'j-long' },
  );
};

const WORDED = new Set(['text', 'label', 'title']);
/**
 * The same recording with another word in every text. The analysis remembers texts it has read, and a real one
 * reads a recording once, so a run that finds its own words again would look faster than it is.
 */
const reworded = (recording: Journey, run: number): string =>
  JSON.stringify(recording, (key, value) =>
    WORDED.has(key) && typeof value === 'string' ? `${value.slice(0, 100)} r${run}x` : value,
  );

/** Takes the next text at each call, and starts again after the last. */
const inTurn = <T>(texts: readonly string[], work: (text: string) => T): (() => T) => {
  let calls = 0;
  return () => work(texts[calls++ % texts.length] ?? '');
};

export interface PackCost {
  readonly observations: number;
  readonly bytes: number;
  readonly runs: number;
  /** From the text of the recording to the findings. */
  readonly analysis: Compared;
  /** From the text of the pack to "nothing has changed". */
  readonly check: Compared;
}

const floor = async (text: string) => {
  JSON.parse(text);
  await sha256(text);
};
const packOf = async (recording: Journey) =>
  canonical(await buildPack({ dossier: { purchase: recording, answers: [] }, shots: [], version: '0' }, sha256));

export const measurePackCost = async (runs: number): Promise<PackCost> => {
  const recording = longJourney();
  const texts = Array.from({ length: runs + WARM_UPS }, (_, run) => reworded(recording, run));
  const packs = await Promise.all(texts.map((text) => packOf(journey.parse(JSON.parse(text)))));
  const [text = '', pack = ''] = [texts[0], packs[0]];
  const { ok } = await verifyPack(pack, sha256);
  if (!ok) throw new Error('the pack that is timed does not pass its own check');
  const analysis = await compare(
    {
      floor: inTurn(texts, floor),
      work: inTurn(texts, (own) => assess({ purchase: journey.parse(JSON.parse(own)), answers: [] })),
    },
    runs,
  );
  const check = await compare(
    { floor: inTurn(packs, floor), work: inTurn(packs, (own) => verifyPack(own, sha256)) },
    runs,
  );
  return { observations: recording.observations.length, bytes: Buffer.byteLength(text), runs, analysis, check };
};
