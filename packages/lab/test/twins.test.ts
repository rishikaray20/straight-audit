// Take away what a case adds and the same ordinary shop is left. So the two twins differ only by that.
import { expect, test } from 'vitest';
import { CASES } from '../src/index.ts';
import type { Stop } from '../src/paths.ts';
import { shopOf } from '../src/registry.ts';
import { NO_PARTS, type Shop } from '../src/shop.ts';
import { drawPage, stopsOf } from './scenes.ts';

/** The address of a shop is part of its checkout frame's address, so it is made the same first. */
const drawn = (shop: Shop, stop: Stop) => drawPage({ ...shop, key: 'same' }, stop);
const bare = ({ inBag: _, plan, ...shop }: Shop): Shop => ({ ...shop, ...NO_PARTS, ...(plan && { plan }) });
/** Every tag and every run of text. Left out: tags that name a script, sums that follow what was added, and
 * the mark on a choice that makes the bill ask the server again. Words in brackets stand on their own. */
const piecesOf = (html: string) =>
  html
    .replaceAll(' data-refresh', '')
    .replace(/<span [^>]*data-paise[^>]*>(?:<span[^>]*>[^<]*<\/span>)*[^<]*<\/span>/g, '')
    .split(/(?=<)|(?<=>)|(?= \()/)
    .filter((piece) => piece.trim() !== '' && !piece.startsWith('<script'));

const missingFrom = (lines: readonly string[], page: readonly string[]) => {
  const left = [...page];
  return lines.filter((line) => {
    const at = left.indexOf(line);
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
};

/** Here the page itself is what differs: another price, another item, another way out, or other words on tax. */
const REWRITES = ['bait-and-switch', 'subscription-trap', 'saas-billing'];
const alike = CASES.filter(
  ({ pattern, kind, id }) => kind === 'planted' && !REWRITES.includes(pattern) && !id.endsWith('tax-added-at-payment'),
);

test.each(alike.map(({ id, twin }) => [id, twin]))('%s and its twin are the same shop underneath', (id, twin) => {
  for (const shop of [shopOf(id), shopOf(twin)]) {
    const plain = bare(shop);
    for (const stop of stopsOf(plain)) {
      expect(missingFrom(piecesOf(drawn(plain, stop)), piecesOf(drawn(shop, stop)))).toEqual([]);
    }
  }
  const [left, right] = [shopOf(id), shopOf(twin)].map((shop) =>
    stopsOf(bare(shop)).map((stop) => drawn(bare(shop), stop)),
  );
  expect(left).toEqual(right);
});

const WORDS_ONLY = CASES.filter(({ pattern, kind }) => pattern === 'confirm-shaming' && kind === 'planted');
test.each(WORDS_ONLY.map(({ id, twin }) => [id, twin]))(
  '%s differs from its twin only in the words for no',
  (id, twin) => {
    const [left, right] = [shopOf(id), shopOf(twin)];
    const [ours, theirs] = [left.popups[0], right.popups[0]];
    expect(ours?.decline).not.toBe(theirs?.decline);
    expect({ ...ours, decline: '' }).toEqual({ ...theirs, decline: '' });
  },
);

test('an honest and a planted shape hold the same words', () => {
  for (const { id, twin } of CASES.filter(({ pattern }) => pattern === 'interface-interference')) {
    const [ours, theirs] = [shopOf(id).popups[0], shopOf(twin).popups[0]];
    expect({ ...ours, shape: '' }).toEqual({ ...theirs, shape: '' });
    expect(ours?.shape).not.toBe(theirs?.shape);
  }
});
