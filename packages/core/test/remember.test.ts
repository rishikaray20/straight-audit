import { expect, test, vi } from 'vitest';
import { remember } from '../src/remember.ts';

test('the same text is worked on once, also when the answer is empty', () => {
  const work = vi.fn((text: string) => text.trim());
  const quick = remember(work);
  expect([quick(' a '), quick(' a '), quick(' '), quick(' ')]).toEqual(['a', 'a', '', '']);
  expect(work).toHaveBeenCalledTimes(2);
});

test('it never holds more than its limit, and a long text is not kept at all', () => {
  const work = vi.fn((text: string) => text.length);
  const quick = remember(work);
  for (let index = 0; index < 2001; index += 1) quick(`text ${index}`);
  quick('text 0');
  expect(work).toHaveBeenCalledTimes(2002);
  const long = 'x'.repeat(301);
  expect([quick(long), quick(long)]).toEqual([301, 301]);
  expect(work).toHaveBeenCalledTimes(2004);
});
