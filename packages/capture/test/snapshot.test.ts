import { observation } from '@straight-audit/core';
import { expect, test } from 'vitest';
import { installAttribution, readStack, takeSnapshot } from '../src/index.ts';

const attribution = installAttribution(window);
const look = () =>
  takeSnapshot({ doc: document, attribution, seq: 0, host: 'demo', visit: 'v1', at: '2026-12-23T10:00:00.000Z' });

test('a row added by a script carries a stack, and one in the page does not', () => {
  document.body.innerHTML =
    '<dl><div><dt>Kurta</dt><dd>\u20b91,299</dd></div><div><dt>Note</dt><dd>none</dd></div></dl>';
  const fee = document.createElement('div');
  fee.innerHTML = '<dt>Platform fee</dt><dd>\u20b929</dd>';
  document.querySelector('dl')?.append(fee);
  const { rows } = observation.parse(look());
  expect(rows.map(({ label, amount, origin }) => [label, amount, origin.from])).toEqual([
    ['Kurta', 129900, 'page'],
    ['Platform fee', 2900, 'script'],
  ]);
});

test('the step is read from the address', () => {
  const start = location.href;
  const stages = ['/cart', '/checkout/payment', '/kurta'].map((path) => {
    history.replaceState(null, '', path);
    return look().stage;
  });
  history.replaceState(null, '', start);
  expect(stages).toEqual(['cart', 'payment', 'product']);
});

test('a row with no words beside its amount still counts, and a hooked insert keeps its order', () => {
  document.body.innerHTML = '<div id="bill"><div data-row><b>\u20b950</b></div></div>';
  const first = document.createElement('div');
  first.setAttribute('data-row', '');
  document.getElementById('bill')?.insertBefore(first, document.getElementById('bill')?.firstChild ?? null);
  expect(look().rows.map(({ amount }) => amount)).toEqual([5000]);
  expect(document.getElementById('bill')?.firstElementChild).toBe(first);
});

test('text and fragments pass through the hook unchanged', () => {
  const fragment = document.createDocumentFragment();
  fragment.append(document.createElement('i'), 'words');
  document.body.replaceChildren(fragment);
  expect(document.body.innerHTML).toBe('<i></i>words');
});

test('a stack is read nearest first, without repeats, queries or this file', () => {
  const stack = `Error
    at add (https://shop.example.in/own.js:1:1)
    at mount (https://shop.example.in/vendor/react.js?v=2:3:4)
    at mount (https://shop.example.in/vendor/react.js?v=2:9:4)
    at https://shop.example.in/theme.js:3:4`;
  expect(readStack(stack, 'https://shop.example.in/own.js').map(({ name, library }) => [name, library])).toEqual([
    ['react.js', true],
    ['theme.js', false],
  ]);
});

test('a script address that cannot be read is left out', () => {
  expect(readStack('Error\n    at <anonymous>:1:1\n    at eval:1:1', '')).toEqual([]);
});
