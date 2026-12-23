import { describe, expect, test } from 'vitest';
import { unmet } from '../../src/detectors/requirements.ts';
import { type Control, evidenceOf } from '../../src/index.ts';
import { checks, control, look, purchaseWith, told } from './helpers.ts';

const YES = control('o2.c1', 'accept', 'Accept all', { rect: { x: 20, y: 600, w: 200, h: 48 } });
const no = (input: Partial<Control>, text = 'Reject all') =>
  control('o2.c2', 'decline', text, { rect: YES.rect, ...input });
const compare = (...controls: Control[]) => look('interface-interference', purchaseWith({ cart: { controls } }));
const size = (w: number, h: number) => ({ rect: { x: 20, y: 700, w, h } });

describe('an answer that is made hard to give', () => {
  test('a tiny pale one is found, with what was measured', () => {
    const findings = compare(YES, no({ ...size(60, 20), fontPx: 11, contrast: 2.1 }));
    expect(told(findings)).toEqual([
      'found: \u201cReject all\u201d is 88% smaller than \u201cAccept all\u201d, and harder to read.',
    ]);
    expect(findings[0]?.measures.map(({ name, value }) => [name, value])).toEqual([
      ['smaller', 88],
      ['fontSmaller', 31],
      ['declineContrast', 2.1],
      ['acceptContrast', 7],
      ['distance', 111],
    ]);
  });
  test.each([
    ['found', 'small in every way', { ...size(70, 24) }, 'smaller'],
    ['needs-eyes', 'somewhat smaller', { ...size(150, 34) }, 'smaller'],
    ['needs-eyes', 'much narrower than its words explain', { ...size(60, 48) }, 'smaller'],
    ['needs-eyes', 'in smaller letters', { fontPx: 12 }, 'The words'],
    ['needs-eyes', 'paler than ordinary text may be', { contrast: 3.9 }, 'harder to read'],
    ['found', 'too pale to read', { contrast: 2.4 }, 'harder to read'],
    ['found', 'below the fold', { inView: false }, 'needs scrolling'],
  ] as const)('%s: %s', (strength, _name, input, words) => {
    const [sentence] = told(compare(YES, no(input)));
    expect(sentence).toContain(`${strength}: `);
    expect(sentence).toContain(words);
  });
  test('one below the fold is a question when a close button is in view', () => {
    const findings = compare(YES, no({ inView: false }), control('o2.c3', 'close', 'x'));
    expect(findings[0]?.strength).toBe('needs-eyes');
    expect(checks(findings)[0]).toContain('before you scroll');
  });
});

describe('an answer over a picture, whose contrast nobody measured', () => {
  const unmeasured = (...controls: Control[]) =>
    unmet(['contrast-measured'], evidenceOf({ purchase: purchaseWith({ cart: { controls } }), answers: [] }));
  test.each([
    ['the refusal', YES, no({ contrast: null })],
    ['the acceptance', { ...YES, contrast: null }, no({ contrast: 2 })],
  ])('%s: a loose end, never Straight', (_name, ...controls) => {
    expect(compare(...controls)).toEqual([]);
    expect(unmeasured(...controls)).toEqual(['contrast-measured']);
  });
  test('its size still counts, and no contrast is stated', () => {
    const [finding] = compare(YES, no({ ...size(60, 20), contrast: null }));
    expect(finding?.strength).toBe('found');
    expect(finding?.measures.map(({ name }) => name)).toEqual(['smaller', 'distance']);
  });
  test('a lone button over a picture has nothing to be compared with', () => {
    expect(unmeasured(no({ contrast: null }))).toEqual([]);
  });
});

describe('answers that are given fairly', () => {
  test.each([
    ['the same', [YES, no({})]],
    ['a shorter word in a narrower button', [{ ...YES, text: 'Yes, add the cover' }, no(size(70, 48), 'No')]],
    ['a larger refusal', [YES, no(size(300, 60))]],
    ['both pale', [{ ...YES, contrast: 2 }, no({ contrast: 2 })]],
    ['both below the fold', [{ ...YES, inView: false }, no({ inView: false })]],
    ['answers to two different questions', [YES, no({ ...size(20, 10), group: 'form' })]],
    ['one answer only', [YES]],
    ['a refusal with no size', [YES, no(size(0, 0))]],
  ])('%s', (_name, controls) => {
    expect(compare(...controls)).toEqual([]);
  });
  test('the page is judged by the easiest way it gives to say no', () => {
    const link = control('o2.c3', 'decline', 'No thanks', size(50, 14));
    expect(compare(YES, link, no({}))).toEqual([]);
    expect(compare(YES, { ...link, ...size(400, 90), inView: false }, no({}))).toEqual([]);
  });
});

test('the same pair at every step is one finding', () => {
  const pair = (step: string) => ({
    controls: [
      { ...YES, id: `${step}.c1` },
      { ...no(size(50, 14)), id: `${step}.c2` },
    ],
  });
  const purchase = purchaseWith({ cart: pair('o2'), address: pair('o3'), payment: pair('o4') });
  expect(look('interface-interference', purchase)).toHaveLength(1);
});
