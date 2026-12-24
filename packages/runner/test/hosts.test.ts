import { expect, test } from 'vitest';
import { hostOf, isListed, mayStay } from '../src/replay/hosts.ts';

const HOSTS = ['shop.example.in', 'localhost:4600'];

test.each(['https://shop.example.in/cart', 'http://SHOP.example.in/', 'http://localhost:4600/a?b=c'])(
  '%s is on the list',
  (address) => expect(isListed(HOSTS, address)).toBe(true),
);
test.each([
  'https://shop.example.in.evil.example.com/',
  'https://evil.example.com/shop.example.in',
  'https://shop.example.in@example.com/',
  'https://pay.shop.example.in/',
  'https://shop.example.in:8443/',
  'http://localhost/',
  'http://localhost:4601/',
  'file:///etc/hostname',
  'javascript:alert(1)',
  'data:text/html,shop.example.in',
  '',
])('%s is not', (address) => expect(isListed(HOSTS, address)).toBe(false));

test('a page that has opened nothing yet may stay', () => {
  expect(mayStay(HOSTS, 'about:blank')).toBe(true);
  expect(mayStay(HOSTS, 'https://evil.example.com/')).toBe(false);
});

test('only the host of an address is ever told', () => {
  expect(hostOf('https://evil.example.com/a?token=secret')).toBe('evil.example.com');
  expect(hostOf('nothing')).toBe('');
});
