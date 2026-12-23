import { expect, test } from 'vitest';
import { readStack } from '../src/index.ts';

const PAGE = 'https://shop.example.in/cart';
const frame = (url: string) => `    at add (${url}:3:4)\n`;

test('a stack is read nearest first, without repeats, queries or this file', () => {
  const stack = `Error
    at add (https://shop.example.in/own.js:1:1)
    at mount (https://shop.example.in/vendor/react.js?v=2:3:4)
    at mount (https://shop.example.in/vendor/react.js?v=2:9:4)
    at https://shop.example.in/theme.js:3:4`;
  expect(readStack(stack, 'https://shop.example.in/own.js')).toEqual([
    { url: 'https://shop.example.in/vendor/react.js', name: 'react.js', library: true },
    { url: 'https://shop.example.in/theme.js', name: 'theme.js', library: false },
  ]);
});

test('an address that cannot be read is left out', () => {
  expect(readStack('Error\n    at <anonymous>:1:1\n    at eval:1:1')).toEqual([]);
  expect(readStack('')).toEqual([]);
});

test.each([
  ['jquery-3.7.1.min.js', true],
  ['react-dom.production.min.js', true],
  ['vue.global.prod.js', true],
  ['webpack-runtime-4f2a9c1b.js', true],
  ['utils.js', true],
  ['fee-helper.js', false],
  ['react-fee-widget.js', false],
  ['checkout-fees.js', false],
  ['theme.js', false],
  ['app.4f2a9c1b.js', false],
])('%s is a library: %s', (name, library) => {
  expect(readStack(frame(`https://cdn.example.com/s/${name}`))).toMatchObject([{ name, library }]);
});

test('the page itself, built scripts and an extension are named so a person understands', () => {
  const names = readStack(
    [PAGE, 'blob:https://shop.example.in/0a1b', 'data:text/javascript,x', 'https://shop.example.in/']
      .map(frame)
      .join(''),
    '',
    PAGE,
  ).map(({ name }) => name);
  expect(names).toEqual([
    'inline script on /cart',
    'script built in the page',
    'script built in the page',
    'shop.example.in',
  ]);
});

test('a stack made to be endless is cut', () => {
  const endless = Array.from({ length: 5000 }, (_, index) => frame(`https://shop.example.in/${index}.js`)).join('');
  expect(readStack(endless)).toHaveLength(12);
  expect(readStack(frame(`https://shop.example.in/${'x'.repeat(5000)}.js`))[0]?.name.length).toBeLessThanOrEqual(120);
});
