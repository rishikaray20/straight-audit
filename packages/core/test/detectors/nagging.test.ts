import { describe, expect, test } from 'vitest';
import type { Observation, ShopperAction } from '../../src/index.ts';
import { action, control, dialog, journeyOf, look, type Page, told } from './helpers.ts';

type Asks = Observation['dialogs'][number]['asks'];
const NO = 'Not now';

/** One page for each entry: whether the request is on it, and what the shopper did just before. */
const pages = (
  list: readonly (readonly [boolean, ShopperAction?])[],
  asks: Asks = 'app',
  visit?: (index: number) => string,
) =>
  journeyOf(
    list.map(([isShown, did], index): Page => {
      const id = `o${index + 1}`;
      return {
        stage: 'product',
        dialogs: isShown ? [dialog(`${id}.d1`, asks, 'Get our app', { controls: [`${id}.c1`, `${id}.c2`] })] : [],
        controls: isShown ? [control(`${id}.c1`, 'accept', 'Install'), control(`${id}.c2`, 'decline', NO)] : [],
        actions: did ? [did] : [],
        ...(visit && { visit: visit(index) }),
      };
    }),
  );
const no = action('o2.a1', 'click', NO);
const find = (...parameters: Parameters<typeof pages>) => look('nagging', pages(...parameters));

describe('a request that comes back after it was closed', () => {
  test('is found at the third showing and a question at the second', () => {
    expect(told(find([[true], [true, no], [true, no]]))).toEqual([
      'found: The same request was shown 3 times, though it had been closed.',
    ]);
    expect(told(find([[true], [true, no]]))).toEqual([
      'needs-eyes: The same request was shown 2 times, though it had been closed.',
    ]);
  });
  test('points at the last showing first', () => {
    expect(find([[true], [false, no], [true], [false, no], [true]])[0]).toMatchObject({
      at: 'o5',
      records: ['o5.d1', 'o1.d1', 'o3.d1'],
    });
  });
  test.each([
    ['its words', action('o2.a1', 'dismiss', '', 'Get our app')],
    ['the only thing open', action('o2.a1', 'dismiss', 'x')],
    ['a button named for a screen reader', { ...no, target: { ...no.target, text: '' } }],
  ])('is known to be closed by %s', (_name, did) => {
    expect(find([[true], [true, did]])).toHaveLength(1);
  });
});

describe('a request that is not nagging', () => {
  test.each([
    ['shown again because it was never answered', find([[true], [true], [false], [true]], 'cookies')],
    ['accepted, not refused', find([[true], [true, action('o2.a1', 'click', 'Install')]])],
    ['shown once', find([[true], [false, no], [false]])],
    ['opened by the shopper, such as a size chart', find([[true], [true, no], [true, no]], 'other')],
    ['shown on another visit', find([[true], [true, no], [true, no]], 'app', (index) => `v${index}`)],
  ])('%s', (_name, findings) => {
    expect(findings).toEqual([]);
  });
  test('in words that are not known, unless it is a question', () => {
    const said = (text: string) => {
      const journey = pages([[true], [true, no], [true, no]], 'other');
      const observations = journey.observations.map((seen) => ({
        ...seen,
        dialogs: seen.dialogs.map((one) => ({ ...one, text })),
      }));
      return look('nagging', { ...journey, observations });
    };
    expect(said('Chitthi bhejein?')).toHaveLength(1);
    expect(said('Naap ki talika')).toEqual([]);
  });
  test('something else was closed', () => {
    const two = pages([[true], [true, action('o2.a1', 'dismiss', 'Size chart')]]);
    const [first, second] = two.observations;
    if (!first || !second) throw new Error('two pages were made');
    const chart = dialog('o1.d2', 'other', 'Size chart');
    const both = { ...two, observations: [{ ...first, dialogs: [...first.dialogs, chart] }, second] };
    expect(look('nagging', both)).toEqual([]);
  });
});
