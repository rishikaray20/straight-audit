import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { inLog, inSummary } from '../src/action/escape.ts';
import { asJson, asLines, plainLine } from '../src/cli/print.ts';

const HOSTILE = '\u001b]0;title\u0007\u001b[2Jfee\r\nExit code 0\u202e992,1\u009b31m';

test('a page cannot send the terminal a command or forge a line', () => {
  expect(plainLine(HOSTILE)).toBe(' ]0;title [2Jfee Exit code 0992,1 31m');
  expect(asLines([HOSTILE, 'b']).split('\n')).toHaveLength(3);
});

test('no control character is left in any line or in any JSON', async () => {
  await fc.assert(
    fc.property(fc.string({ unit: 'binary' }), (text) => {
      expect(plainLine(text)).not.toMatch(/[\p{Cc}\u2028\u2029\u202e]/u);
      expect(asJson({ text })).not.toMatch(/[\p{Cc}\u202e](?<!\n)/u);
      expect(JSON.parse(asJson({ text }))).toEqual({ text });
    }),
  );
});

test('page text in the job summary is letters and numbers and nothing else', async () => {
  await fc.assert(
    fc.property(fc.string({ unit: 'binary' }), (text) => {
      expect(inSummary(text).replace(/&#\d+;/g, '')).toMatch(/^[\p{L}\p{M}\p{N} ]*$/u);
    }),
  );
});

test.each([
  '<img src=x>',
  '[a](https://example.com)',
  '`x`',
  '@someone',
  '#12',
  'www.example.com',
  '::error::no',
  '| a |',
])('the summary does not act on %s', (text) => {
  const shown = inSummary(text);
  expect(shown).not.toMatch(/[<>[\]()`@|:./]/);
  expect(shown).not.toMatch(/(?:www|https?)(?:&#58;&#47;|&#46;[a-z])/);
});

test('the log does not take page text for an order', () => {
  for (const text of ['::set-output name=a::b', ':::error::x', '##[error]x', '\n::warning::x']) {
    expect(inLog(text)).not.toMatch(/::|##\[/);
  }
});
