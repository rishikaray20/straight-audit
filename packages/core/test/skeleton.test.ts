import { describe, expect, test } from 'vitest';
import { list, nullable, object, oneOf, optional, record, tagged, text } from '../src/contract/index.ts';
import { culprit, say, sayCheck, sayFinding, sayOrigin, showMeasure } from '../src/copy/index.ts';
import {
  assess,
  ContractError,
  canonical,
  formatRupees,
  journey,
  parsePrice,
  refIn,
  verifyPack,
} from '../src/index.ts';
import { demoJourney, makeJourney, makeObservation, rupees, scriptOrigin } from './fixtures/index.ts';
import { sha256 } from './fixtures/sha256.ts';

describe('validators', () => {
  const shape = object({
    name: text(5),
    tag: optional(oneOf('a', 'b')),
    more: optional(nullable(record(list(text())))),
  });
  test('accept what fits and name the place that does not', () => {
    expect(shape.parse({ name: 'cord', more: { a: ['b'] } })).toEqual({ name: 'cord', more: { a: ['b'] } });
    expect(shape.parse({ name: 'cord', more: null })).toEqual({ name: 'cord', more: null });
    for (const bad of [
      null,
      [],
      { name: 'too long' },
      { name: 'cord', extra: 1 },
      { name: 'cord', tag: 'c' },
      { name: 'cord', more: [] },
    ])
      expect(() => shape.parse(bad)).toThrow(ContractError);
    expect(() => list(text(), 1).parse(['a', 'b'])).toThrow('a list of at most 1');
  });
  test('pick a shape by its tag', () => {
    const either = tagged('is', { cord: object({ is: oneOf('cord') }) });
    expect(either.parse({ is: 'cord' })).toEqual({ is: 'cord' });
    for (const bad of [null, { is: 'toString' }, { is: 3 }]) expect(() => either.parse(bad)).toThrow(ContractError);
  });
  test('reject a journey with a fraction of a paisa', () => {
    const bad = demoJourney();
    const [first] = bad.observations;
    expect(() =>
      journey.parse({ ...bad, observations: [{ ...first, rows: [{ ...first?.rows[0], amount: 1.5 }] }] }),
    ).toThrow('paise');
  });
});

describe('words', () => {
  test('fill in values as plain text and leave an unknown name alone', () => {
    expect(say('panel.recording', { site: '<b>shop</b>' })).toBe('Recording <b>shop</b>');
    expect(say('panel.recording')).toBe('Recording {site}');
    expect(say('panel.record', {}, { 'panel.record': 'other' })).toBe('other');
  });
  test('leave out characters that would turn the amount after a name around', () => {
    const turned = (letter: string) =>
      say('finding.sneak.item', { label: `Gift${letter} wrap`, amount: '\u20b91,299' });
    for (const letter of '\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069')
      expect(turned(letter)).toBe('Gift wrap, \u20b91,299. You did not add it.');
    expect(turned('\u200d')).toContain('\u200d');
  });
  test('show each kind of number', () => {
    const shown = (['paise', 'percent', 'ratio', 'ms', 'px', 'count'] as const).map((unit) =>
      showMeasure({ unit, value: 3_605_000 }),
    );
    expect(shown).toEqual(['\u20b936,050', '3605000%', '3605000.0 to 1', '01:00:05', '3605000 px', '3605000']);
    expect(showMeasure({ unit: 'ms', value: 599_000 })).toBe('09:59');
  });
  test('name the script to fix, or say why it cannot be named', () => {
    const library = { url: 'http://localhost/react.js', name: 'react.js', library: true };
    expect(culprit({ from: 'script', chain: [library, { ...library, name: 'fees.js', library: false }] })).toBe(
      'fees.js',
    );
    expect(sayOrigin({ from: 'script', chain: [library] })).toBe('Put there by react.js.');
    expect(sayOrigin({ from: 'script', chain: [] })).toContain('no record');
    expect(sayOrigin({ from: 'page' })).toContain('your server or theme');
    expect(sayOrigin({ from: 'unknown', why: 'frame-closed' })).toContain('frame');
  });
  test('a finding reads as a sentence and says how to check it', () => {
    const { findings } = assess({ purchase: demoJourney(), answers: [] });
    const finding = findings.find(({ words }) => words.label === 'Platform fee');
    if (!finding) throw new Error('the demo has a finding');
    expect(sayFinding(finding)).toBe('\u20b929 Platform fee, first shown at the last step.');
    expect(sayCheck(finding)).toContain('Platform fee');
    expect(sayFinding({ ...finding, say: 'nothing.known' })).toBe('nothing.known');
  });
});

describe('ledger and assessment', () => {
  test('reads a discount, a missing total and a bill that is short', () => {
    const rows = [
      { label: 'Kurta', amount: rupees(500) },
      { label: 'Coupon', amount: rupees(50) },
      { label: 'Subtotal', amount: rupees(500) },
    ];
    const { ledger } = assess({
      purchase: makeJourney([
        makeObservation(0, 'cart', { rows }),
        makeObservation(1, 'payment', { rows: [...rows, { label: 'Total', amount: rupees(453) }] }),
      ]),
      answers: [],
    });
    expect(ledger?.steps.map(({ state, readings }) => [state, readings[0]?.remainder])).toEqual([
      ['no-total', undefined],
      ['remainder', 300],
    ]);
    expect(ledger?.first).toBeNull();
  });
  test('a dossier with nothing in it has only loose ends, and an answer never makes one straight', () => {
    const answer = { pattern: 'rogue-malware', text: 'We reviewed every script.', at: '2026-12-23T10:00:00.000Z' };
    const { sections, ledger } = assess({ answers: [answer] });
    expect(ledger).toBeNull();
    expect(new Set(sections.map(({ verdict }) => verdict))).toEqual(new Set(['loose-end']));
    expect(sections.at(-1)?.answer).toEqual(answer);
  });
  test('an observation taken out of the middle is noticed', () => {
    const whole = demoJourney();
    const { sections } = assess({
      purchase: { ...whole, observations: whole.observations.toSpliced(2, 1) },
      answers: [],
    });
    expect(sections.find(({ pattern }) => pattern === 'drip-pricing')?.missing).toContain('recording-whole');
  });
});

describe('requirements', () => {
  const missingFor = (dossier: Parameters<typeof assess>[0], pattern: string) =>
    assess(dossier).sections.find((section) => section.pattern === pattern)?.missing;
  test('a cancellation on its own leaves every purchase requirement unmet', () => {
    const cancel = makeJourney([makeObservation(0, 'cancel')], { purpose: 'cancel' });
    expect(missingFor({ cancel, answers: [] }, 'drip-pricing')).toEqual([
      'product-seen',
      'cart-seen',
      'payment-seen',
      'totals-read',
    ]);
  });
  test('a large frame that could not be read is a loose end, a small one is not', () => {
    const framed = (covers: number) => {
      const frame = { origin: 'http://localhost:4601', rect: { x: 0, y: 0, w: 10, h: 10 }, covers, readable: false };
      const whole = demoJourney();
      return { ...whole, observations: whole.observations.map((seen) => ({ ...seen, frames: [frame] })) };
    };
    expect(missingFor({ purchase: framed(60), answers: [] }, 'drip-pricing')).toEqual(['frames-readable']);
    expect(missingFor({ purchase: framed(2), answers: [] }, 'drip-pricing')).toEqual([]);
  });
  test('an unfinished recording is never whole', () => {
    expect(missingFor({ purchase: { ...demoJourney(), finished: null }, answers: [] }, 'drip-pricing')).toEqual([
      'recording-finished',
      'recording-whole',
    ]);
  });
});

test('amounts are written the Indian way', () => {
  expect([0, 5, 100, 12990000, -12850].map((amount) => formatRupees(amount as never))).toEqual([
    '\u20b90',
    '\u20b90.05',
    '\u20b91',
    '\u20b91,29,900',
    '-\u20b9128.50',
  ]);
});

describe('pack', () => {
  test('canonical text sorts keys, drops nothing silently and refuses what JSON cannot hold', () => {
    expect(canonical({ b: 1, a: [true, null, 'x'], c: undefined })).toBe('{"a":[true,null,"x"],"b":1}');
    for (const bad of [Number.NaN, '\ud800', () => 0]) expect(() => canonical(bad)).toThrow(TypeError);
  });
  test('a file that is not a pack is unreadable, not a crash', async () => {
    expect(await verifyPack('{}', sha256)).toEqual({
      ok: false,
      seal: null,
      problems: [{ kind: 'unreadable', at: 'file' }],
    });
  });
});

test('references outside the purchase carry the journey they belong to', () => {
  expect([refIn('purchase', 'o1'), refIn('cancel', 'o1')]).toEqual(['o1', 'cancel:o1']);
  expect(parsePrice('no amount here')).toBeNull();
  expect(scriptOrigin('a.js').from).toBe('script');
});
