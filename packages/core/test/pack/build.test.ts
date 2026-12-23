import { describe, expect, test } from 'vitest';
import { assess, openPack } from '../../src/index.ts';
import { planOf, purchaseWith } from '../detectors/helpers.ts';
import { makeJourney } from '../fixtures/index.ts';
import { PICTURES } from '../fixtures/random.ts';
import { build, check, dossier, shotRef, shots } from './helpers.ts';

describe('a pack', () => {
  test('holds each thing once, in one order', async () => {
    const { records } = await build();
    expect(records.map(({ payload }) => payload.kind)).toEqual([
      'start',
      ...Array.from({ length: 4 }, () => 'observation'),
      'reading',
      'reading',
      'observation',
      'observation',
      'answer',
      'assessment',
    ]);
    expect(records.map(({ seq }) => seq)).toEqual(records.map((_, index) => index));
    expect(records[0]?.payload).toMatchObject({
      journeys: [
        { id: 'j-purchase', purpose: 'purchase', observations: 4, readings: 2 },
        { id: 'j-cancel', purpose: 'cancel', observations: 2, readings: 0 },
      ],
    });
  });
  test('gives back what went in', async () => {
    const pack = await build();
    expect(openPack(pack)).toEqual({ dossier, assessment: assess(dossier) });
    expect(pack.seal).toBe(pack.records.at(-1)?.hash);
    expect(await check(pack)).toEqual({ ok: true, seal: pack.seal, problems: [] });
  });
  test('says when a recording was never finished, and how much was claimed when it was', async () => {
    const open = { ...purchaseWith(), finished: null };
    const short = { ...planOf('cancel', [{}]), finished: { at: '2026-12-23T10:05:00.000Z', observations: 3 } };
    const pack = await build({ dossier: { purchase: open, cancel: short, answers: [] }, shots: [] });
    const [first] = pack.records;
    expect(first?.payload).toMatchObject({ journeys: [{ observations: 4 }, { observations: 3 }] });
    expect(JSON.stringify(first)).not.toContain('"finishedAt":null');
    expect(openPack(pack).dossier).toEqual({ purchase: open, cancel: short, answers: [] });
    expect((await check(pack)).ok).toBe(true);
  });
  test('can be empty', async () => {
    const pack = await build({ dossier: { answers: [] }, shots: [] });
    expect(pack.records.map(({ payload }) => payload.kind)).toEqual(['start', 'assessment']);
    expect((await check(pack)).ok).toBe(true);
    expect(openPack({ ...pack, records: [] })).toEqual({ dossier: { answers: [] }, assessment: null });
  });
});

describe('pictures', () => {
  test('are stored in the order the records name them, and only if one does', async () => {
    const stray = { id: 's9', webp: PICTURES[0].webp };
    expect((await build({ shots: [stray, ...shots.toReversed()] })).shots).toEqual(shots);
  });
  test('one that two steps name is stored once', async () => {
    const shot = shotRef('s1', PICTURES[0]);
    const purchase = purchaseWith({ product: { shot }, cart: { shot } });
    const pack = await build({ dossier: { purchase, answers: [] } });
    expect(pack.shots).toEqual(shots.slice(0, 1));
    expect((await check(pack)).ok).toBe(true);
  });
});

describe('what cannot be put in a pack', () => {
  test('two journeys with one id, or one given as another', async () => {
    const cancel = makeJourney([], { id: 'j-purchase', purpose: 'cancel' });
    await expect(build({ dossier: { ...dossier, cancel } })).rejects.toThrow('need different ids');
    await expect(build({ dossier: { ...dossier, subscribe: cancel } })).rejects.toThrow('subscribe');
  });
  test('something that could not be read back', async () => {
    await expect(build({ shots: [{ id: 's1', webp: 'not base64!' }] })).rejects.toThrow('base64');
  });
  test('half a character is replaced, so a recording is not lost over a cut word', async () => {
    const cut = `${'a'.repeat(10)}\ud83d`;
    const purchase = purchaseWith({ cart: { title: cut } });
    const pack = await build({ dossier: { purchase, answers: [] }, shots: [] });
    expect(openPack(pack).dossier.purchase?.observations[1]?.title).toBe(`${'a'.repeat(10)}\ufffd`);
    expect((await check(pack)).ok).toBe(true);
  });
});
