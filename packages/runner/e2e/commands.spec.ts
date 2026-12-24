// The built command line and the committed Action, run as programs of their own the way a merchant runs them.
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import type { TestInfo } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { CASES, type Lab, startLab } from '@straight-audit/lab';
import { configFor, scriptsFor } from '../bench/lab/play-case.ts';

const CLI = 'packages/runner/src/cli.ts';
const ACTION = 'action/dist/main.mjs';

const run = (program: string, args: readonly string[], env: Readonly<Record<string, string>> = {}) =>
  new Promise<{ exit: number | null; text: string }>((resolve) => {
    const child = spawn(process.execPath, [program, ...args], { env: { ...process.env, ...env } });
    let text = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (part) => {
        text += part;
      });
    }
    child.on('close', (exit) => resolve({ exit, text }));
  });

const write = async (info: TestInfo, lab: Lab, id: string): Promise<string> => {
  const one = CASES.find((entry) => entry.id === id);
  const [script] = scriptsFor(lab, one?.journeys ?? []);
  await writeFile(info.outputPath('journey.json'), JSON.stringify(script));
  const config = info.outputPath('straight-audit.json');
  await writeFile(config, JSON.stringify(configFor(lab)));
  return config;
};

let lab: Lab;
test.beforeAll(async () => {
  lab = await startLab();
});
test.afterAll(() => lab.close());

test('replay, verify and diff work one after the other, and the pack opens', async ({ page }, info) => {
  const config = await write(info, lab, 'drip-pricing/planted/platform-fee-at-payment');
  const pack = info.outputPath('pack.html');
  const replayed = await run(CLI, ['replay', '--config', config, '--out', pack]);
  expect(replayed.text).toContain('₹29 Platform fee, first shown at the last step. Put there by checkout-fees.js.');
  expect(replayed.exit).toBe(1);
  expect(await run(CLI, ['verify', pack])).toMatchObject({ exit: 0 });
  expect(await run(CLI, ['diff', pack, pack])).toEqual({ exit: 0, text: 'Nothing changed.\n' });
  await page.goto(`file://${pack}`);
  await expect(page.getByText('Platform fee').first()).toBeVisible();
});

test('the Action writes its summary, its outputs and the pack', async ({ browserName: _ }, info) => {
  const env = {
    AUDIT_CONFIG: await write(info, lab, 'drip-pricing/honest/platform-fee-on-product-page'),
    AUDIT_OUT: info.outputPath('pack.html'),
    GITHUB_OUTPUT: info.outputPath('output'),
    GITHUB_STEP_SUMMARY: info.outputPath('summary'),
  };
  const { exit, text } = await run(ACTION, [], env);
  expect(text).toContain('Buying: 13 of 13 steps played.');
  // The job is failed by a later step, after the pack was uploaded.
  expect(exit).toBe(0);
  expect(await readFile(env.GITHUB_OUTPUT, 'utf8')).toMatch(/^pack=.+pack\.html\nseal=[0-9a-f]{64}\nresult=0\n$/);
  expect(await readFile(env.GITHUB_STEP_SUMMARY, 'utf8')).toMatch(/^<h2>/);
  expect(await run(CLI, ['verify', env.AUDIT_OUT])).toMatchObject({ exit: 0 });
});

test('the bundle holds no path of the machine it was built on', async () => {
  const text = await readFile(ACTION, 'utf8');
  expect(text).not.toContain(process.cwd());
  expect(text).not.toMatch(/\/(?:home|Users|workspaces)\//);
});
