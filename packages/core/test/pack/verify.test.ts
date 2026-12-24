import { describe, expect, test } from 'vitest';
import { canonical, type PackData, type Payload, refIn } from '../../src/index.ts';
import { linkHash } from '../../src/pack/chain.ts';
import { demoJourney, makeJourney, makeObservation, rupees } from '../fixtures/index.ts';
import { sha256 } from '../fixtures/sha256.ts';
import { build, check, forged, kindsIn, shots } from './helpers.ts';

type Edit = (payloads: Payload[]) => Payload[];
const pack = await build();
const zeros = '0'.repeat(64);
/** Puts something else in one record and leaves every hash as it was. */
const at = (index: number, edit: (record: PackData['records'][number]) => object): PackData => ({
  ...pack,
  records: pack.records.map((record, position) => (position === index ? { ...record, ...edit(record) } : record)),
});
const inStart =
  (edit: (head: Extract<Payload, { kind: 'start' }>['journeys'][number]) => object): Edit =>
  (payloads) =>
    payloads.map((item) =>
      item.kind === 'start' ? { ...item, journeys: item.journeys.map((head) => ({ ...head, ...edit(head) })) } : item,
    );

describe('one changed record is one problem, at the record that was changed', () => {
  test('its words', async () => {
    const changed = at(2, ({ payload }) => ({
      payload:
        payload.kind === 'observation'
          ? { ...payload, observation: { ...payload.observation, title: 'Other' } }
          : payload,
    }));
    expect((await check(changed)).problems).toEqual([{ kind: 'payload-changed', at: 'record 2' }]);
  });
  test('its words and the hash of them', async () => {
    const payload = {
      kind: 'answer' as const,
      answer: { pattern: 'rogue-malware', text: 'Fine.', at: '2026-12-23T11:00:00.000Z' },
    };
    const payloadHash = await sha256(canonical(payload));
    const [half, relinked] = await Promise.all([
      check(at(9, () => ({ payload, payloadHash }))),
      linkHash(9, pack.records[9]?.previous ?? '', payloadHash, sha256).then((hash) =>
        check(at(9, () => ({ payload, payloadHash, hash }))),
      ),
    ]);
    expect(half.problems.filter(({ kind }) => kind === 'chain-broken')).toEqual([
      { kind: 'chain-broken', at: 'record 9' },
    ]);
    // Worked out again for one record only, it no longer fits the next one.
    expect(relinked.problems.filter(({ kind }) => kind === 'chain-broken')).toEqual([
      { kind: 'chain-broken', at: 'record 10' },
    ]);
  });
  test('the name of a whole observation, so that a finding points to nothing', async () => {
    const found = await build({ dossier: { purchase: demoJourney(), answers: [] }, shots: [] });
    const renamed = found.records.flatMap(({ payload }, index) => {
      if (payload.kind !== 'observation') return [];
      const other = { ...payload, observation: { ...payload.observation, id: 'o9' } };
      const records = found.records.map((record, at) => (at === index ? { ...record, payload: other } : record));
      return [{ ...found, records }];
    });
    expect(renamed.length).toBeGreaterThan(1);
    const results = await Promise.all(renamed.map(kindsIn));
    for (const kinds of results) expect(kinds).toEqual(expect.arrayContaining(['payload-changed', 'findings-differ']));
  });
  test('its number, its hash or the one before', async () => {
    expect((await check(at(3, () => ({ seq: 30 })))).problems).toEqual([
      { kind: 'wrong-order', at: 'record 3' },
      { kind: 'chain-broken', at: 'record 3' },
    ]);
    expect((await check(at(3, () => ({ previous: zeros })))).problems).toEqual([
      { kind: 'chain-broken', at: 'record 3' },
    ]);
    expect((await check(at(3, () => ({ hash: zeros })))).problems).toEqual([
      { kind: 'chain-broken', at: 'record 3' },
      { kind: 'chain-broken', at: 'record 4' },
    ]);
    expect(await check({ ...pack, seal: zeros })).toEqual({
      ok: false,
      seal: zeros,
      problems: [{ kind: 'seal-differs', at: 'seal' }],
    });
  });
});

describe('a record that is taken out, put in or moved', () => {
  test.each(pack.records.map((_, index) => index))('number %i', async (index) => {
    const { records } = pack;
    const [record] = records.slice(index, index + 1);
    if (!record) throw new Error('every index has a record');
    for (const other of [
      records.toSpliced(index, 1),
      records.toSpliced(index, 0, record),
      records.toSpliced(index, 1).toSpliced((index + 1) % records.length, 0, record),
    ])
      expect((await check({ ...pack, records: other })).ok).toBe(false);
  });
  test('nothing at all is not a pack that can be trusted', async () => {
    expect(await kindsIn({ ...pack, records: [], seal: zeros })).toEqual([
      'wrong-order',
      'picture-changed',
      'findings-differ',
    ]);
  });
});

describe('a chain that was worked out again', () => {
  test('is accepted when nothing was changed', async () => {
    expect(await kindsIn(await forged(pack, (payloads) => payloads))).toEqual([]);
  });
  test.each<[string, Edit, string[]]>([
    [
      'a finding taken out of the assessment',
      (payloads) =>
        payloads.map((item) =>
          item.kind === 'assessment' ? { ...item, assessment: { ...item.assessment, sections: [] } } : item,
        ),
      ['findings-differ'],
    ],
    [
      'a price changed',
      (payloads) =>
        payloads.map((item) =>
          item.kind === 'observation' && item.observation.stage === 'payment'
            ? { ...item, observation: { ...item.observation, rows: [] } }
            : item,
        ),
      ['findings-differ'],
    ],
    ['an observation taken out', (payloads) => payloads.toSpliced(3, 1), ['findings-differ']],
    ['a reading taken out', (payloads) => payloads.toSpliced(5, 1), ['wrong-order', 'findings-differ']],
    [
      'two answers and assessments changed round',
      (payloads) => [...payloads.slice(0, -2), ...payloads.slice(-2).reverse()],
      ['wrong-order'],
    ],
    ['no assessment', (payloads) => payloads.slice(0, -1), ['wrong-order', 'findings-differ']],
    ['a second assessment', (payloads) => [...payloads, ...payloads.slice(-1)], ['wrong-order']],
    ['no start', (payloads) => payloads.slice(1), ['wrong-order', 'picture-changed', 'findings-differ']],
    ['a second start', (payloads) => [...payloads.slice(0, 1), ...payloads], ['wrong-order']],
    [
      'an observation of a journey nobody announced',
      (payloads) =>
        payloads.toSpliced(1, 0, { kind: 'observation', journey: 'j-other', observation: makeObservation(0, 'cart') }),
      ['wrong-order'],
    ],
    [
      'a reading of a journey nobody announced',
      (payloads) => payloads.map((item) => (item.kind === 'reading' ? { ...item, journey: 'j-other' } : item)),
      ['wrong-order', 'findings-differ'],
    ],
    [
      'more observations than the recording had',
      inStart(() => ({ observations: 1 })),
      ['wrong-order', 'findings-differ'],
    ],
    [
      'a purpose there is not',
      inStart(() => ({ purpose: 'refund' })),
      ['wrong-order', 'picture-changed', 'findings-differ'],
    ],
    [
      'two journeys for one purpose',
      inStart(() => ({ purpose: 'purchase' })),
      ['wrong-order', 'picture-changed', 'findings-differ'],
    ],
  ])('%s', async (_name, edit, expected) => {
    expect(await kindsIn(await forged(pack, edit))).toEqual(expected);
  });
  test('two observations of one journey changed round', async () => {
    const swapped = await forged(pack, (payloads) => {
      const [start, one, two, ...rest] = payloads;
      return start && one && two ? [start, two, one, ...rest] : payloads;
    });
    // Nothing says it was moved, but the detectors see steps out of order and no longer agree.
    expect(await kindsIn(swapped)).toEqual(['findings-differ']);
  });
});

describe('pictures', () => {
  const [first, second, third] = shots;
  if (!first || !second || !third) throw new Error('there are three pictures');
  test.each([
    ['one is missing', [first, third], [{ kind: 'picture-missing', at: 's2' }]],
    [
      'one is another picture',
      [first, { ...second, webp: first.webp }, third],
      [{ kind: 'picture-changed', at: 's2' }],
    ],
    ['one is there twice', [first, second, third, third], [{ kind: 'picture-changed', at: 'cancel:s1' }]],
    [
      'one is named by no record',
      [first, second, third, { ...first, id: 's9' }],
      [{ kind: 'picture-changed', at: 's9' }],
    ],
    [
      'two have changed places',
      [second, first, third],
      [
        { kind: 'picture-changed', at: 's2' },
        { kind: 'picture-changed', at: 's1' },
      ],
    ],
  ])('%s', async (_name, given, problems) => {
    expect((await check({ ...pack, shots: given })).problems).toEqual(problems);
  });
  test('one that was never given is said to be missing, not hidden', async () => {
    const without = await build({ shots: [] });
    expect((await check(without)).problems.map(({ at: id }) => id)).toEqual(['s1', 's2', refIn('cancel', 's1')]);
  });
});

describe('a file that is not a pack', () => {
  test.each([
    ['nothing', ''],
    ['not JSON', '{'],
    ['another JSON', '[]'],
    ['a field too many', canonical({ ...pack, more: 1 })],
    ['a newer format', canonical({ ...pack, schema: 2 })],
    ['half a character', canonical(pack).replace('Kapas Lane', '\\ud800')],
  ])('%s', async (_name, text) => {
    expect(await check(text)).toEqual({ ok: false, seal: null, problems: [{ kind: 'unreadable', at: 'file' }] });
  });
  test.each([
    ['spaces', (text: string) => `${text}\n`],
    ['keys in another order', () => JSON.stringify({ ...pack, format: pack.format })],
    ['a letter written as an escape', (text: string) => text.replace('Kapas', '\\u004bapas')],
    ['a key given twice', (text: string) => text.replace('{"format"', '{"schema":1,"format"')],
  ])('%s make it not canonical', async (_name, edit) => {
    expect((await check(edit(canonical(pack)))).problems).toEqual([{ kind: 'not-canonical', at: 'file' }]);
  });
});

test('every byte of a small pack matters: changed in each of three ways, or taken out', async () => {
  const small = await build({
    dossier: {
      purchase: makeJourney([makeObservation(0, 'cart', { rows: [{ label: 'कुर्ता', amount: rupees(1) }] })]),
      answers: [],
    },
    shots: [],
  });
  const bytes = Buffer.from(canonical(small), 'utf8');
  const unnoticed: number[] = [];
  for (const [index, byte] of bytes.entries()) {
    const changed = [byte ^ 0x01, byte ^ 0x20, byte ^ 0x80].map((value) => bytes.with(index, value));
    for (const other of [...changed, Buffer.concat([bytes.subarray(0, index), bytes.subarray(index + 1)])])
      if ((await check(Buffer.from(other).toString('utf8'))).ok) unnoticed.push(index);
  }
  expect(bytes.length).toBeGreaterThan(3000);
  expect(unnoticed).toEqual([]);
}, 120_000);
