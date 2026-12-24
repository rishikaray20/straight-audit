// What the Action writes: the summary, the outputs, and the seal in the merchant's own history.
import { execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import type { PatternId } from '@straight-audit/core';
import { beforeAll, describe, expect, test } from 'vitest';
import { act } from '../src/action/act.ts';
import { storeSeal } from '../src/action/seal.ts';
import { summaryOf } from '../src/action/summary.ts';
import type { Desk } from '../src/cli/desk.ts';
import { explain } from '../src/cli/main.ts';
import { linesOf } from '../src/outcome/lines.ts';
import type { Outcome } from '../src/outcome/outcome.ts';
import { deskIn, type Folder, tempFolder } from './desk.ts';

const HOSTILE = '</li><script>x</script> [a](https://evil.example.com) @someone\n\n# Title\n::error::x `code`';
const told = (pattern: PatternId, says: string) => ({ pattern, says, check: '', origin: 'Put there by fees.js.' });
const outcome = (over: Partial<Outcome> = {}): Outcome => ({
  ...{ exit: 1, site: 'https://shop.example.in', seal: 'a'.repeat(64), stops: [], changes: null, known: [], look: [] },
  journeys: [{ purpose: 'purchase', steps: 9, played: 9, byHand: [] }],
  sections: [
    { pattern: 'drip-pricing', verdict: 'found', missing: [] },
    { pattern: 'nagging', verdict: 'straight', missing: [] },
    { pattern: 'subscription-trap', verdict: 'loose-end', missing: ['subscribe-recorded'] },
  ],
  fresh: [told('drip-pricing', HOSTILE)],
  timers: { tried: 0, earlier: 0 },
  ...over,
});

describe('the job summary', () => {
  const summary = summaryOf(outcome(), ['A note.']);

  test('is one block without an empty line, so Markdown is never read in it', () => {
    expect(summary.trimEnd()).not.toMatch(/\n\s*\n/);
  });
  test('holds no tag, link or name that came from the page', () => {
    const tags = new Set(summary.match(/<\/?[a-z0-9]+/g));
    expect([...tags].sort()).toEqual(['</h2', '</h3', '</li', '</p', '</ul', '<h2', '<h3', '<li', '<p', '<ul']);
    expect(summary.replace(/<\/?(?:h2|h3|li|p|ul)>/g, '')).not.toMatch(/[<>[\]`@]|:\/\/|::/);
  });
  test('still says what was found, what is loose and what is straight', () => {
    const text = summary.replace(/&#8203;/g, '').replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
    expect(text).toContain('Put there by fees.js.');
    expect(text).toContain('Subscription trap: Record a subscription to test this.');
    expect(text).toContain('<h3>Straight</h3>\n<ul><li>Nagging</li></ul>');
    expect(text).toContain('A note.');
  });
});

describe('the lines for a person', () => {
  test('say what was compared, what stopped, and what the experiments moved', () => {
    const lines = linesOf(
      outcome({
        ...{ exit: 3, fresh: [], known: [told('drip-pricing', 'Fee.')], look: [told('nagging', 'Shown twice.')] },
        changes: [{ pattern: 'drip-pricing', says: 'Fee went from ₹9 to ₹19.', breaks: false }],
        journeys: [{ purpose: 'purchase', steps: 9, played: 4, byHand: [{ stage: 'payment', day: '2026-12-01' }] }],
        stops: [{ purpose: 'purchase', step: 5, name: '', reason: 'too-long', what: '60' }],
        timers: { tried: 5, earlier: 2 },
      }),
      'pack.html',
    );
    expect(lines).toContain('Buying: 4 of 9 steps played.');
    expect(lines).toContain('The replay stopped at step 5. A pack holds 60 steps at the most.');
    expect(lines).toContain('Payment was last recorded by hand on 2026-12-01.');
    expect(lines).toContain('  Drip pricing: Fee went from ₹9 to ₹19.');
    expect(lines).toContain('New since the last pack');
    expect(lines.join(' ')).toContain('Moving the browser clock does not move the clock of your server.');
    expect(lines).toContain('Readings from earlier packs were compared too: 2.');
  });
});

describe('the seal in the project history', () => {
  let folder: Folder;
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', ...args], {
      cwd,
      encoding: 'utf8',
    });

  beforeAll(async () => {
    folder = await tempFolder();
    await mkdir(folder.path('origin'));
    git(folder.path('origin'), 'init', '--bare', '--quiet');
    git(folder.path(''), 'clone', '--quiet', folder.path('origin'), folder.path('shop'));
    const shop = folder.path('shop');
    git(shop, 'checkout', '--quiet', '-b', 'main');
    await folder.write('shop/theme.css', 'a{}');
    git(shop, 'add', '.');
    const WRITER = ['-c', 'user.name=Shop', '-c', 'user.email=shop@example.com'];
    git(shop, ...WRITER, 'commit', '--quiet', '-m', 'first');
    git(shop, 'push', '--quiet', 'origin', 'main');
  });

  test('is one line in one file, and nothing else is committed', async () => {
    await folder.write('shop/theme.css', 'b{}');
    const note = { folder: folder.path('shop'), file: 'seals.txt', branch: 'main', line: '2026-12-01 abc\nforged' };
    expect(await storeSeal(note)).toBe(true);
    expect(git(folder.path('origin'), 'show', '--name-only', '--format=%an', 'main').trim().split(/\n+/)).toEqual([
      'github-actions[bot]',
      'seals.txt',
    ]);
    expect(git(folder.path('origin'), 'show', 'main:seals.txt')).toBe('2026-12-01 abc forged\n');
  });
  test('is not written without a branch to push to', async () => {
    const note = { folder: folder.path('shop'), file: 'other.txt', branch: '', line: 'x' };
    expect(await storeSeal(note)).toBe(false);
    await expect(readFile(folder.path('shop/other.txt'))).rejects.toThrow();
  });
  test('says no when the push is refused, and does not fail', async () => {
    const note = { folder: folder.path(''), file: 'seals.txt', branch: 'main', line: 'x' };
    expect(await storeSeal(note)).toBe(false);
  });
});

test('a config that is missing ends the job with a sentence and the result 2', async () => {
  const folder = await tempFolder();
  const printed: string[] = [];
  const desk: Desk = { ...deskIn(folder), print: (text) => void printed.push(text) };
  const env = {
    AUDIT_CONFIG: folder.path('none.json'),
    GITHUB_OUTPUT: folder.path('out'),
    GITHUB_STEP_SUMMARY: folder.path('sum'),
  };
  expect(await act(env, desk)).toBe(2);
  expect(printed.join('')).toBe('The audit could not start.\nnone.json cannot be read.\n');
  expect(await readFile(folder.path('out'), 'utf8')).toBe('result=2\n');
  expect(await readFile(folder.path('sum'), 'utf8')).toContain('cannot be read');
});

test('a mistake in the program itself is not told as a wrong use', async () => {
  const folder = await tempFolder();
  const desk: Desk = {
    ...deskIn(folder),
    print: () => {
      throw new TypeError('a mistake');
    },
  };
  await expect(act({ AUDIT_CONFIG: folder.path('none.json') }, desk)).rejects.toThrow('a mistake');
  expect(explain(new TypeError('a mistake'))).toBeNull();
});
