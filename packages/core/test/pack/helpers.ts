// Packs to take apart. The audit below names two pictures and has every kind of record in it.
import { buildPack, canonical, type Dossier, type PackData, type Payload, verifyPack } from '../../src/index.ts';
import { buildChain } from '../../src/pack/chain.ts';
import { offer, planOf, productTimer, purchaseWith, reading } from '../detectors/helpers.ts';
import { PICTURES } from '../fixtures/random.ts';
import { sha256 } from '../fixtures/sha256.ts';

const [first, second] = PICTURES;
export const shotRef = (id: string, { hash }: { readonly hash: string }) => ({
  id,
  hash,
  w: 390,
  h: 844,
  scale: 1,
  painted: [],
});

export const dossier: Dossier = {
  purchase: purchaseWith(
    {
      product: { offer, timers: [productTimer], shot: shotRef('s1', first) },
      payment: { shot: shotRef('s2', second) },
    },
    {
      id: 'j-purchase',
      timerReadings: [
        reading('t1', 'first-visit', { left: 600 }),
        reading('t2', 'fresh-profile', { after: 60, left: 540 }),
      ],
    },
  ),
  cancel: planOf('cancel', [{ shot: shotRef('s1', second) }, {}]),
  answers: [{ pattern: 'rogue-malware', text: 'Every script was reviewed.', at: '2026-12-23T11:00:00.000Z' }],
};
export const shots = [
  { id: 's1', webp: first.webp },
  { id: 's2', webp: second.webp },
  { id: 'cancel:s1', webp: second.webp },
];

export const build = (input: Partial<Parameters<typeof buildPack>[0]> = {}) =>
  buildPack({ dossier, shots, version: '0.1.0', ...input }, sha256);

export const check = (pack: unknown) => verifyPack(typeof pack === 'string' ? pack : canonical(pack), sha256);

/** The kinds of problem found, without repeats, in the order they are told. */
export const kindsIn = async (pack: unknown) => [...new Set((await check(pack)).problems.map(({ kind }) => kind))];

/** Somebody who edits a file and works the whole chain out again. Only what the records say can give it away. */
export const forged = async (pack: PackData, edit: (payloads: Payload[]) => Payload[]): Promise<PackData> => {
  const records = await buildChain(edit(pack.records.map(({ payload }) => payload)), sha256);
  return { ...pack, records, seal: records.at(-1)?.hash ?? pack.seal };
};
