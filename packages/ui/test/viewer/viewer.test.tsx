import {
  buildPack,
  canonical,
  type Dossier,
  type PackData,
  packFile,
  readPackFile,
  unescaped,
  type VerifyResult,
  verifyPack,
} from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import * as fc from 'fast-check';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { browserSha256 } from '../../src/viewer/sha256.ts';
import { Viewer } from '../../src/viewer/viewer.tsx';
import { HOSTILE, KEPT_SHOTS, purchase } from '../fixtures/journey.ts';
import { findProblems } from '../layout/inspect.ts';
import { accessProblems, clear, drawn, findAll, press, show, textOf } from '../stage.ts';

const makePack = (dossier: Dossier = { purchase: purchase(), answers: [] }): Promise<PackData> =>
  buildPack({ dossier, shots: dossier.purchase ? [...KEPT_SHOTS] : [], version: '0.1.0' }, browserSha256);
const showText = async (text: string) => {
  show(<Viewer text={text} />);
  await drawn();
};
const checked = async () => {
  press(say('report.check'));
  await vi.waitUntil(() => ![say('report.checking'), ''].includes(textOf('.seal-status')));
  return textOf('.seal-status');
};
afterEach(clear);

test('hashes the way SHA-256 is published', async () => {
  expect(await browserSha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

describe('a pack', () => {
  test('is drawn from its records, and its own text passes the check', async () => {
    const pack = await makePack();
    await showText(canonical(pack));
    expect(textOf('h1')).toContain('localhost:4600');
    expect(textOf('.seal-hash')).toBe(pack.seal);
    expect(await checked()).toBe(say('report.checked.ok'));
    expect(findProblems()).toEqual([]);
    expect(await accessProblems()).toEqual([]);
  });
  test('with one amount changed fails the check', async () => {
    const text = canonical(await makePack());
    const edited = text.replace('"amount":2900', '"amount":1900');
    expect(edited).not.toBe(text);
    await showText(edited);
    expect(await checked()).not.toBe(say('report.checked.ok'));
  });
  test('without its assessment is assessed again and still fails the check', async () => {
    const pack = await makePack();
    const records = pack.records.filter(({ payload }) => payload.kind !== 'assessment');
    await showText(canonical({ ...pack, records }));
    expect(findAll('.entry, .group .line')).toHaveLength(13);
    expect(await checked()).not.toBe(say('report.checked.ok'));
  });
  test('with nothing in it is still a report', async () => {
    await showText(canonical(await makePack({ answers: [] })));
    expect(textOf('h1')).toBe(say('report.title.empty'));
  });
});

test.each([
  ['nothing', ''],
  ['half a file', '{"format":'],
  ['another file', '{"format":"other"}'],
])('the text of %s is said to be unreadable', async (_, text) => {
  await showText(text);
  expect(textOf('h1')).toBe(say('viewer.unreadable.title'));
  expect(findAll('button')).toHaveLength(0);
  expect(await accessProblems()).toEqual([]);
});

describe('the text as it was sealed', () => {
  const HASH = `${'A'.repeat(43)}=`;
  const fileOf = (data: PackData) =>
    packFile({ data, script: '', style: '', scriptHash: HASH, styleHash: HASH, title: 'Pack' });
  /** What the browser hands the viewer: the words of the data element, as they are written in the file. */
  const writtenIn = (html: string) =>
    new DOMParser().parseFromString(html, 'text/html').getElementById('pack')?.textContent ?? '';
  const sayingOf = (words: string, more = ''): PackData => ({
    format: 'straight-audit-pack',
    schema: 1,
    records: [],
    shots: [{ id: words, webp: more }],
    seal: '',
  });
  const comesBack = (data: PackData) => {
    const html = fileOf(data);
    const text = unescaped(writtenIn(html));
    expect(text).toBe(canonical(data));
    expect(text).toBe(readPackFile(html));
  };
  test('comes back whatever a page said', async () => {
    await fc.assert(fc.property(fc.string({ unit: 'binary' }), (words) => comesBack(sayingOf(words))));
  });
  test('keeps a backslash that only looks like an escape', () => {
    comesBack(sayingOf('\\u003c', HOSTILE));
  });
  test('is what the check reads', async () => {
    const pack = await makePack();
    const result: VerifyResult = await verifyPack(unescaped(writtenIn(fileOf(pack))), browserSha256);
    expect(result).toEqual({ ok: true, seal: pack.seal, problems: [] });
  });
});
