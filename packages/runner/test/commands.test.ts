// Everything the commands do that needs no browser: which exit code, and which sentence.
import { unlink } from 'node:fs/promises';
import type { AuditConfig, ReplayScript } from '@straight-audit/core';
import { demoJourney, makeJourney, makeObservation, rupees } from '@straight-audit/core/fixtures';
import { beforeAll, describe, expect, test } from 'vitest';
import { GUEST } from '../bench/lab/play-case.ts';
import { type Folder, packOf, run, tempFolder, writeParts } from './desk.ts';

let folder: Folder;
const config: AuditConfig = { schema: 1, hosts: ['shop.example.in'], journeys: ['journey.json'], guest: GUEST };
const script: ReplayScript = {
  ...{ schema: 1, site: 'https://shop.example.in', purpose: 'purchase' },
  steps: [{ do: 'open', path: '/' }],
};
const plainBill = makeJourney([
  makeObservation(0, 'cart', {
    rows: [
      { label: 'Kurta', amount: rupees(1299) },
      { label: 'Total', amount: rupees(1299) },
    ],
  }),
]);

beforeAll(async () => {
  folder = await tempFolder();
  await writeParts(folder, { collector: '', helper: '', painter: '' });
  await folder.write('fee.html', await packOf({ purchase: demoJourney(), answers: [] }));
  await folder.write('plain.html', await packOf({ purchase: plainBill, answers: [] }));
  await folder.write('config.json', JSON.stringify(config));
  await folder.write('journey.json', JSON.stringify(script));
});

describe('verify', () => {
  test('a pack as it was sealed gives 0 and prints the seal', async () => {
    const { exit, text } = await run(folder, ['verify', folder.path('fee.html')]);
    expect(exit).toBe(0);
    expect(text).toMatch(/^Nothing in fee\.html has changed since it was sealed\.\nSeal: [0-9a-f]{64}\n$/);
  });
  test('one changed amount gives 1 and names the record', async () => {
    const changed = (await packOf({ purchase: demoJourney(), answers: [] })).replace('"amount":2900', '"amount":2800');
    const { exit, text } = await run(folder, ['verify', await folder.write('changed.html', changed)]);
    expect(exit).toBe(1);
    expect(text).toMatch(/^This file has been changed\./);
    expect(text).toMatch(/Changed: record \d+\./);
  });
  test('records that are true in a page that is not give 1', async () => {
    const page = (await packOf({ purchase: demoJourney(), answers: [] })).replace(
      '<style>',
      '<style>.found{display:none}',
    );
    const path = await folder.write('page.html', page);
    expect(await run(folder, ['verify', path])).toEqual({
      exit: 1,
      text: 'This file has been changed. One place differs.\n  The page around the records is not the one this version makes.\n',
    });
    const other = await run(folder, ['verify', path], { version: '0.2.0' });
    expect(other.exit).toBe(0);
    expect(other.text).toContain('The page that draws them was made by version 0.0.0 and was not checked.');
  });
  test('a file without a pack in it gives 1', async () => {
    const path = await folder.write('other.html', '<h1>Hello</h1>');
    expect(await run(folder, ['verify', path])).toEqual({
      exit: 1,
      text: 'This file has been changed. One place differs.\n  The data cannot be read, or the file holds more than a report.\n',
    });
  });
  test('a file that is not there gives 2, and its folder is not repeated', async () => {
    expect(await run(folder, ['verify', folder.path('gone.html')])).toEqual({
      exit: 2,
      text: 'gone.html cannot be read.\n',
    });
  });
  test('as JSON it says the same', async () => {
    const { exit, text } = await run(folder, ['verify', folder.path('fee.html'), '--json']);
    expect(exit).toBe(0);
    expect(JSON.parse(text)).toMatchObject({ exit: 0, ok: true, problems: [] });
  });
});

describe('diff', () => {
  const compare = (...args: string[]) =>
    run(folder, ['diff', ...args.map((name) => (name.startsWith('@') ? folder.path(name.slice(1)) : name))]);

  test('the same pack twice gives 0', async () => {
    expect(await compare('@fee.html', '@fee.html')).toEqual({ exit: 0, text: 'Nothing changed.\n' });
  });
  test('a fee that was not there before gives 1 and is named', async () => {
    const { exit, text } = await compare('@plain.html', '@fee.html');
    expect(exit).toBe(1);
    expect(text).toContain('Drip pricing: Platform fee. This was not found last time.');
  });
  test('a fee that is gone breaks nothing', async () => {
    expect((await compare('@fee.html', '@plain.html')).exit).toBe(0);
  });
  test('a pack that was changed is not compared, and gives 1', async () => {
    const changed = (await packOf({ purchase: demoJourney(), answers: [] })).replace('Platform fee', 'Other fee');
    const path = await folder.write('changed.html', changed);
    expect(await run(folder, ['diff', path, folder.path('fee.html')])).toEqual({
      exit: 1,
      text: 'changed.html has been changed since it was sealed, so it is not compared.\n',
    });
  });
  test('something that is no pack gives 2', async () => {
    const path = await folder.write('other.html', '<h1>Hello</h1>');
    expect((await run(folder, ['diff', path, path])).exit).toBe(2);
  });
  test('as JSON it lists each change with its sentence', async () => {
    const { text } = await compare('@plain.html', '@fee.html', '--json');
    const { exit, changes } = JSON.parse(text) as { exit: number; changes: { breaks: boolean; says: string }[] };
    expect(exit).toBe(1);
    expect(changes.some(({ breaks, says }) => breaks && says !== '')).toBe(true);
  });
});

describe('replay, before any browser is opened', () => {
  const replay = (name: string) => run(folder, ['replay', '--config', folder.path(name)]);

  test('says which built file is missing', async () => {
    await writeParts(folder, { collector: '', helper: '', painter: '' });
    await unlink(folder.path('viewer.js'));
    expect(await replay('config.json')).toEqual({ exit: 2, text: 'viewer.js is missing. Run make build first.\n' });
  });
  test('says how to install the browser when there is none', async () => {
    await writeParts(folder, { collector: '', helper: '', painter: '' });
    const { exit, text } = await replay('config.json');
    expect(exit).toBe(2);
    expect(text).toBe('The browser did not start. Install it with: npx playwright install chromium\n');
  });
  test.each([
    ['no config', undefined, 'bad.json cannot be read.\n'],
    ['no JSON', '{', 'bad.json cannot be used: it is not JSON.\n'],
    [
      'an option to go on at a phone code',
      JSON.stringify({ ...config, atPhoneCode: 'go-on' }),
      /^bad\.json cannot be used: /,
    ],
    [
      'a journey that is missing',
      JSON.stringify({ ...config, journeys: ['none.json'] }),
      'none.json cannot be read.\n',
    ],
    [
      'two journeys of one kind',
      JSON.stringify({ ...config, journeys: ['journey.json', 'journey.json'] }),
      'journey.json cannot be used: it holds a second journey for purchase, and one of each is the most.\n',
    ],
    [
      'a shop that is not on the list',
      JSON.stringify({ ...config, hosts: ['other.example.in'] }),
      'journey.json cannot be used: its shop, shop.example.in, is not in the list of hosts in the config.\n',
    ],
  ])('%s gives 2', async (_, text, sentence) => {
    if (text !== undefined) await folder.write('bad.json', text);
    const ran = await replay('bad.json');
    expect(ran.exit).toBe(2);
    expect(ran.text).toMatch(sentence);
  });
  test('a last pack that was changed is not compared with', async () => {
    await folder.write('changed.html', (await packOf({ answers: [] })).replace('0.0.0', '0.0.1'));
    const args = ['replay', '--config', folder.path('config.json'), '--before', folder.path('changed.html')];
    expect((await run(folder, args)).exit).toBe(2);
  });
});

describe('lab', () => {
  test('opens the practice shop and closes it when it is told to stop', async () => {
    const stop = new AbortController();
    const addresses: string[] = [];
    const print = (text: string) => {
      addresses.push((JSON.parse(text) as { url: string }).url);
      stop.abort();
    };
    const { exit } = await run(folder, ['lab', '--port', '0', '--json'], { signal: stop.signal, print });
    expect(exit).toBe(0);
    expect(addresses).toEqual([expect.stringMatching(/^http:\/\/localhost:\d+$/)]);
  });
  test('explains when the shop is not there', async () => {
    const { exit, text } = await run(folder, ['lab'], { lab: new URL('file:///nowhere/index.ts') });
    expect(exit).toBe(2);
    expect(text).toMatch(/^The practice shop is part of the project repository and is not here\./);
  });
  test('says when it did not start', async () => {
    const broken = new URL(`file://${await folder.write('broken.mjs', 'throw new Error();')}`);
    expect(await run(folder, ['lab', '--port', '0'], { lab: broken })).toEqual({
      exit: 2,
      text: 'The practice shop did not start. The port may be in use.\n',
    });
  });
  test.each(['-1', '65536', 'x'])('refuses the port %s', async (port) => {
    expect((await run(folder, ['lab', `--port=${port}`])).exit).toBe(2);
  });
});

test('wrong use gives 2, with the usage or as JSON', async () => {
  const { exit, text } = await run(folder, ['reply']);
  expect(exit).toBe(2);
  expect(text.split('\n').slice(0, 3)).toEqual([
    'There is no command called reply.',
    'Use it like this:',
    expect.stringContaining('straight-audit replay'),
  ]);
  const json = await run(folder, ['reply', '--json']);
  expect(JSON.parse(json.text)).toEqual({ exit: 2, problem: 'There is no command called reply.' });
});
