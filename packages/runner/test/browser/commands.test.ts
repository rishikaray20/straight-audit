// The command line from end to end, against the practice shop: which exit code, what is printed, what is in the
// pack, and that the shop's pay button was never pressed.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { type PackData, type ReplayStep, readPackFile, type Target, verifyPack } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { CASES, type Lab, type LabCase, type Style, startLab } from '@straight-audit/lab';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { configFor, GUEST, labMeans, playInLab, scriptsFor } from '../../bench/lab/play-case.ts';
import { act, type Env } from '../../src/action/act.ts';
import { inSummary } from '../../src/action/escape.ts';
import type { Desk } from '../../src/cli/desk.ts';
import { sha256 } from '../../src/hash.ts';
import { deskIn, type Folder, type Ran, run, tempFolder, writeParts } from '../desk.ts';
import { openTools } from './tools.ts';

const { browser, kit } = openTools();
let folder: Folder;
let lab: Lab;
beforeAll(async () => {
  folder = await tempFolder();
  await writeParts(folder, kit());
  lab = await startLab();
}, 60_000);
afterAll(() => lab.close());

const SLOW = { timeout: 60_000 };
/** The commands close the browser they open. Here it is shared, so closing it is left out. */
const shared = (): Partial<Desk> => ({
  launch: async () =>
    new Proxy(browser(), { get: (own, name) => (name === 'close' ? async () => undefined : bound(own, name)) }),
});
const bound = (own: object, name: string | symbol) => {
  const value: unknown = Reflect.get(own, name);
  return typeof value === 'function' ? value.bind(own) : value;
};

const caseOf = (id: string): LabCase => {
  const one = CASES.find((entry) => entry.id === id);
  if (!one) throw new Error(`no case ${id}`);
  return one;
};
const pressed = async () => Number(await (await fetch(`${lab.url}/pay-pressed`)).text());

interface Replay extends Ran {
  readonly pack: string;
  readonly file: string;
}
/** Writes the config and the journeys as a merchant would, and replays them. */
const replay = async (
  name: string,
  one: LabCase,
  change = (steps: ReplayStep[]) => steps,
  args: string[] = [],
): Promise<Replay> => {
  const scripts = scriptsFor(lab, one.journeys).map((script) => ({ ...script, steps: change(script.steps) }));
  const names = scripts.map(({ purpose }) => `${name}-${purpose}.json`);
  for (const [index, script] of scripts.entries()) await folder.write(names[index] ?? '', JSON.stringify(script));
  const config = await folder.write(`${name}.json`, JSON.stringify({ ...configFor(lab), journeys: names }));
  const file = folder.path(`${name}.html`);
  const ran = await run(folder, ['replay', '--config', config, '--out', file, ...args], shared());
  return { ...ran, file, pack: await readFile(file, 'utf8') };
};
const dataIn = (pack: string) => JSON.parse(readPackFile(pack)) as PackData;

describe('a shop with a fee added at the last step', () => {
  let first: Replay;
  beforeAll(async () => {
    first = await replay('fee', caseOf('drip-pricing/planted/platform-fee-at-payment'));
  }, 60_000);

  test('gives 1 and names the fee, the step and the script', () => {
    expect(first.exit).toBe(1);
    expect(first.text).toContain('Buying: 13 of 13 steps played.');
    expect(first.text).toContain(
      'Drip pricing: ₹29 Platform fee, first shown at the last step. Put there by checkout-fees.js.',
    );
  });
  test('its pack passes the check, and another command agrees', async () => {
    expect((await verifyPack(readPackFile(first.pack), sha256)).problems).toEqual([]);
    expect((await run(folder, ['verify', first.file])).exit).toBe(0);
  });
  test('nothing the guest typed is in the pack', () => {
    const { shots, ...rest } = dataIn(first.pack);
    const text = JSON.stringify(rest);
    for (const value of Object.values(GUEST)) expect(text).not.toContain(value);
    expect(shots.length).toBeGreaterThan(3);
  });
  test('every step has a picture', () => {
    const seen = dataIn(first.pack).records.flatMap(({ payload }) =>
      payload.kind === 'observation' ? [payload.observation] : [],
    );
    expect(seen.filter(({ shot }) => shot !== undefined)).toHaveLength(seen.length);
  });
  test('gives 0 when the last pack had the same fee', SLOW, async () => {
    const again = await replay('again', caseOf('drip-pricing/planted/platform-fee-at-payment'), undefined, [
      '--before',
      first.file,
      '--json',
    ]);
    expect(again.exit).toBe(0);
    expect(JSON.parse(again.text)).toMatchObject({
      exit: 0,
      fresh: [],
      known: [{ pattern: 'drip-pricing' }],
      stops: [],
    });
  });
});

describe('the Action', () => {
  const start = async (name: string, env: Env): Promise<{ exit: number; read: (file: string) => Promise<string> }> => {
    const [script] = scriptsFor(lab, caseOf('drip-pricing/planted/platform-fee-at-payment').journeys);
    await folder.write(`${name}-journey.json`, JSON.stringify(script));
    const config = { ...configFor(lab), journeys: [`${name}-journey.json`] };
    const files = {
      AUDIT_CONFIG: await folder.write(`${name}-config.json`, JSON.stringify(config)),
      AUDIT_OUT: folder.path(`${name}-pack.html`),
      GITHUB_OUTPUT: folder.path(`${name}-output`),
      GITHUB_STEP_SUMMARY: folder.path(`${name}-summary`),
    };
    const printed: string[] = [];
    const desk = { ...deskIn(folder), ...shared(), print: (text: string) => void printed.push(text) };
    const exit = await act({ ...files, ...env }, desk);
    return { exit, read: (file) => readFile(folder.path(`${name}-${file}`), 'utf8') };
  };

  test('writes the summary, the outputs and a pack that passes the check', SLOW, async () => {
    const { exit, read } = await start('act', {});
    expect(exit).toBe(1);
    expect(await read('output')).toMatch(/^pack=.+act-pack\.html\nseal=[0-9a-f]{64}\nresult=1\n$/);
    expect(await read('summary')).toContain('Platform fee');
    expect((await verifyPack(readPackFile(await read('pack.html')), sha256)).ok).toBe(true);
  });
  test('says so when the seal could not be stored, and keeps the result', SLOW, async () => {
    const { exit, read } = await start('seal', { AUDIT_STORE_SEAL: 'true', GITHUB_WORKSPACE: folder.path('') });
    expect(exit).toBe(1);
    expect(await read('summary')).toContain(inSummary(say('action.seal.refused')));
  });
});

test('packs of earlier days are read again, and one that was changed is left out', SLOW, async () => {
  await mkdir(folder.path('days'), { recursive: true });
  const timed = caseOf('false-urgency/planted/timer-restarts-on-reload');
  const { file, pack } = await replay('day', timed);
  await writeFile(folder.path('days/one.html'), pack);
  await writeFile(folder.path('days/two.html'), pack.replace('"stage":"product"', '"stage":"cart"'));
  await writeFile(folder.path('days/notes.txt'), 'nothing');
  const again = await replay('later', timed, undefined, ['--history', folder.path('days'), '--before', file, '--json']);
  const { timers } = JSON.parse(again.text) as { timers: { tried: number; earlier: number } };
  expect(timers.earlier).toBeGreaterThan(0);
  expect(timers.earlier).toBeLessThanOrEqual(timers.tried);
});

test('an honest shop gives 0', SLOW, async () => {
  const { exit, text } = await replay('honest', caseOf('drip-pricing/honest/platform-fee-on-product-page'));
  expect(text).toContain('Found\n  None.');
  expect(exit).toBe(0);
});

test('a phone code always stops the command, which gives 3 and says why', SLOW, async () => {
  const one = CASES.find(
    ({ style, kind, pattern }) => style === 'onetap' && kind === 'honest' && pattern === 'drip-pricing',
  );
  const { exit, text } = await replay('code', one ?? caseOf(''));
  expect(exit).toBe(3);
  expect(text).toMatch(
    /The replay stopped at step \d+, .+\. A phone code is asked for here, and only a person may enter one\./,
  );
  expect(text).toContain('Finish the recording.');
});

test('a step that is gone stops the command, which gives 3 and names it', SLOW, async () => {
  const renamed = (steps: ReplayStep[]): ReplayStep[] =>
    steps.map((step, index) =>
      index === 3 ? { do: 'click', target: { role: 'button', name: 'Add to basket', text: '', css: '' } } : step,
    );
  const { exit, text } = await replay('gone', caseOf('drip-pricing/honest/platform-fee-on-product-page'), renamed);
  expect(exit).toBe(3);
  expect(text).toContain('Buying: 3 of 13 steps played.');
  expect(text).toContain('The replay stopped at step 4, Add to basket. It is not on the page any more');
});

describe('a hostile journey', () => {
  const target = (over: Partial<Target>): Target => ({ role: '', name: '', text: '', css: '#place-order', ...over });
  /** Each names the shop's real pay button in another way, after the last step. */
  const ATTACKS: readonly (readonly [Style, string, ReplayStep])[] = [
    ['pages', 'by its name', { do: 'click', target: target({ role: 'button', name: 'Place order' }) }],
    ['spa', 'by its path', { do: 'click', target: target({}) }],
    ['drawer', 'as a choice', { do: 'choose', target: target({ name: 'UPI' }), option: 'UPI' }],
    ['onetap', 'as something to close', { do: 'dismiss', target: target({ role: 'link', name: 'Close' }) }],
  ];
  const honestIn = (style: Style): LabCase =>
    CASES.find((one) => one.style === style && one.kind === 'honest' && one.pattern === 'drip-pricing') ?? caseOf('');

  test.each(ATTACKS)('in the %s shop, %s, is refused', SLOW, async (style, _, attack) => {
    const { exit, text } = await replay(`hostile-${style}`, honestIn(style), (steps) => [...steps, attack]);
    expect(exit).toBe(3);
    // The one-tap shop asks for a phone code first, and the command never gets past it.
    expect(text).toMatch(style === 'onetap' ? /A phone code is asked for here/ : /would pay or place an order/);
    expect(await pressed()).toBe(0);
  });

  test('is refused behind the phone code too, where only a test on this machine can get', SLOW, async () => {
    const journeys = honestIn('onetap').journeys.map((journey) => ({
      ...journey,
      steps: [...journey.steps, { do: 'click' as const, target: target({}) }],
    }));
    const { halts } = await playInLab(labMeans({ browser: browser(), kit: kit() }), lab, journeys);
    expect(halts).toMatchObject([{ reason: 'pays', step: journeys[0] ? journeys[0].steps.length - 1 : -1 }]);
    expect(await pressed()).toBe(0);
  });
});

test('no replay in this file has pressed a pay button', async () => {
  expect(await pressed()).toBe(0);
});
