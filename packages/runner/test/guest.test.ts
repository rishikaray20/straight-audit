import { expect, test } from 'vitest';
import { GUEST } from '../bench/lab/play-case.ts';
import { hideTyped, typedFor } from '../src/replay/guest.ts';

test('a line break in the config never becomes the Enter key', () => {
  expect(typedFor({ ...GUEST, address: '12 Lake Road\n' }, 'address')).toBe('12 Lake Road');
  expect(typedFor({ ...GUEST, name: 'Asha\r\nVerma\t' }, 'name')).toBe('Asha Verma');
});

test.each([
  ['https://shop.example.in/u/Asha%20Verma/app.js', 'https://shop.example.in/u/\u2022\u2022\u2022/app.js'],
  ['/orders/9000000000/9000000000', '/orders/\u2022\u2022\u2022/\u2022\u2022\u2022'],
  ['/hello/ASHA-verma', '/hello/\u2022\u2022\u2022'],
  ['/theme.js', '/theme.js'],
])('what the guest typed is hidden in %s', (text, kept) => {
  expect(hideTyped(text, [GUEST.name, GUEST.phone])).toBe(kept);
});
