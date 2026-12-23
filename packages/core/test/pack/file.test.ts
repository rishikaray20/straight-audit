import { createHash } from 'node:crypto';
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { canonical, type PackFileParts, packData, packFile, readPackFile } from '../../src/index.ts';
import { purchaseWith } from '../detectors/helpers.ts';
import { rupees } from '../fixtures/index.ts';
import { HOSTILE, randomAudit } from '../fixtures/random.ts';
import { build, check } from './helpers.ts';

const base64 = (text: string) => createHash('sha256').update(text, 'utf8').digest('base64');
const script = "document.getElementById('root').textContent = '$& $1 $$';";
const style = 'body{color:#1a1a17}';
const pack = await build();
const fileOf = (input: Partial<PackFileParts> = {}) =>
  packFile({
    data: pack,
    script,
    style,
    scriptHash: base64(script),
    styleHash: base64(style),
    title: 'Report',
    ...input,
  });
const count = (text: string, part: RegExp) => text.match(part)?.length ?? 0;

const HARD = [
  ...HOSTILE,
  '</script><img src=x onerror=alert(1)>',
  '</SCRIPT >',
  '<!--',
  '-->',
  '<script',
  '\\u003c',
  '\\\\u003c',
  '\\',
  '"',
  "'",
  '<script type="application/json" id="pack">',
];
const hostile = fc
  .array(fc.oneof(fc.constantFrom(...HARD), fc.string({ unit: 'binary', maxLength: 8 })), { maxLength: 6 })
  .map((parts) => parts.join('').slice(0, 200));

describe('a pack file', () => {
  test('asks for nothing: the policy names one script and one style and refuses the rest', () => {
    const [, policy] = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(fileOf()) ?? [];
    expect(policy?.split('; ')).toEqual([
      "default-src 'none'",
      `script-src 'sha256-${base64(script)}'`,
      `style-src 'sha256-${base64(style)}'`,
      'img-src data:',
      'font-src data:',
      "base-uri 'none'",
      "form-action 'none'",
    ]);
    expect(fileOf()).not.toMatch(/<link|<iframe|\bsrc=/i);
  });
  test('sets the policy before anything it applies to, and keeps the script and style as they were hashed', () => {
    const html = fileOf();
    expect(html.startsWith('<!doctype html>\n<html lang="en-IN">')).toBe(true);
    expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf('<style>'));
    expect(html).toContain(`<script>${script}</script>`);
    expect(html).toContain(`<style>${style}</style>`);
    expect(html).toContain('<noscript>');
  });
  test('writes a title as text', () => {
    expect(fileOf({ title: `</title><script>'"&` })).toContain(
      '<title>&lt;/title&gt;&lt;script&gt;&#39;&quot;&amp;</title>',
    );
  });
  test.each([
    ['', 'empty'],
    [`${'A'.repeat(43)}`, 'too short'],
    [`${'A'.repeat(43)}=' 'unsafe-inline`, 'more than a hash'],
    [`${'A'.repeat(43)}=\n`, 'a line end'],
  ])('refuses a hash that is not one: %j', (hash) => {
    expect(() => fileOf({ scriptHash: hash })).toThrow('policy hash');
    expect(() => fileOf({ styleHash: hash })).toThrow('policy hash');
  });
  test('refuses a script or a style that would end its own element', () => {
    for (const bad of ['"</script>"', '"</SCRIPT"', '/* <!-- */ "<script>"'])
      expect(() => fileOf({ script: bad })).toThrow('script');
    expect(() => fileOf({ style: 'a{content:"</style>"}' })).toThrow('style');
    expect(fileOf({ script: '"<!-- alone"' })).toContain('<!-- alone');
  });
});

describe('text from a page cannot leave the data', () => {
  test('and comes back exactly as it was', async () => {
    await fc.assert(
      fc.asyncProperty(hostile, hostile, async (label, title) => {
        const purchase = purchaseWith({
          cart: { title, rows: [{ label, shown: title.slice(0, 40), amount: rupees(1) }] },
        });
        const data = await build({ dossier: { purchase, answers: [] }, shots: [] });
        const html = fileOf({ data });
        expect(count(html, /<script/gi)).toBe(2);
        expect(count(html, /<\/script/gi)).toBe(2);
        expect(html).not.toMatch(/<!--|onerror=alert\(1\)>/);
        const text = readPackFile(html);
        expect(text).toBe(canonical(data));
        expect((await check(text)).ok).toBe(true);
      }),
      { numRuns: 300 },
    );
  }, 60_000);
  test('for whole audits with pictures', async () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const data = await build(randomAudit(seed));
      const text = readPackFile(fileOf({ data }));
      expect(packData.parse(JSON.parse(text))).toEqual(data);
      expect((await check(text)).ok).toBe(true);
    }
  });
  test('and the browser reads the same data without our help', () => {
    // The page's own program may use JSON.parse on the element, since the escapes are ordinary JSON.
    const [, inside = ''] = /id="pack">([\s\S]*?)<\/script>/.exec(fileOf()) ?? [];
    expect(JSON.parse(inside)).toEqual(pack);
    expect(inside).not.toMatch(/[<>&\u2028\u2029]/);
  });
});

describe('reading a file that is not ours', () => {
  test.each([
    ['nothing', ''],
    ['another page', '<!doctype html><title>Shop</title>'],
    ['cut off', '<script type="application/json" id="pack">{"format"'],
  ])('%s gives nothing, which is unreadable', async (_name, html) => {
    expect(readPackFile(html)).toBe('');
    expect((await check(readPackFile(html))).problems).toEqual([{ kind: 'unreadable', at: 'file' }]);
  });
});
