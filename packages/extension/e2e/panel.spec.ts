// Each state of the side panel as the browser shows it, at 360 wide. The pictures are kept with the results of
// the run, to be looked at.
import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { say } from '@straight-audit/core/copy';
import type { Outcome, Recording } from '../src/recording/state.ts';
import { recordingOf } from './rig/audit.ts';
import { barriersIn } from './rig/axe.ts';
import type { PanelDriver } from './rig/panel.ts';
import { openRecorder, type Recorder } from './rig/recorder.ts';
import { type Served, servePages } from './rig/serve.ts';
import { isStill, startFromPanel } from './rig/start.ts';

let recorder: Recorder;
let served: Served;
test.beforeEach(async () => {
  [recorder, served] = await Promise.all([openRecorder(), servePages()]);
});
test.afterEach(async () => {
  await recorder.close();
  await served.close();
});

const WIDTH = 360;
const HEIGHT = 760;

/** Waits for the words, looks for barriers and for anything wider than the panel, and keeps a picture. */
const look = async (panel: PanelDriver, name: string, words: string) => {
  await expect.poll(() => panel.text(), { message: name }).toContain(words);
  await isStill(panel);
  expect(await barriersIn(panel.evaluate), name).toEqual([]);
  expect(await panel.evaluate('document.documentElement.scrollWidth'), name).toBeLessThanOrEqual(WIDTH);
  await writeFile(test.info().outputPath(`panel-${name}.png`), await panel.picture());
};

const change = (values: { recording?: Recording | null; outcome?: Outcome }) =>
  recorder.worker.evaluate(async (next) => {
    const gone = Object.entries(next).filter(([, value]) => value === null);
    await chrome.storage.session.remove(gone.map(([name]) => name));
    await chrome.storage.session.set(Object.fromEntries(Object.entries(next).filter(([, value]) => value !== null)));
  }, values);

test('every state of the panel is there and has no barriers', async () => {
  test.setTimeout(150_000);
  const { page } = recorder;
  await page.goto(served.shop);
  const site = new URL(served.shop).host;
  const panel = await recorder.pressToolbar();
  await panel.resize(WIDTH, HEIGHT);
  await look(panel, '01-first', say('panel.first.title'));
  await panel.press(say('panel.record'));
  await look(panel, '02-ask', say('panel.ask.title', { site }));
  await panel.press(say('panel.ask.notNow'));
  await startFromPanel(recorder, panel);
  await look(panel, '03-recording', say('panel.recording', { site }));

  const now = await recordingOf(recorder);
  if (!now) throw new Error('Nothing is being recorded.');
  // These need another company, a full disk or a mistake, so the worker's notes are changed by hand.
  const other = 'https://pay.example.com';
  const states: [string, string, Partial<Recording>][] = [
    ['04-frame', say('panel.frame.title', { site: 'pay.example.com' }), { ask: { origin: other, about: 'frame' } }],
    ['05-toolbar', say('panel.toolbar.title'), { needsClick: true }],
    ['06-stop', say('panel.stop.title'), { atPay: true }],
    ['07-finishing', say('panel.finishing'), { phase: 'finishing' }],
    ['08-error', say('panel.error.title'), { failed: true }],
  ];
  for (const [name, words, input] of states) {
    await change({ recording: { ...now, ...input } });
    await look(panel, name, words);
  }
  const over = { tab: now.tab, book: '', found: 0, eyes: 0, tested: 9, loose: 4 };
  const outcomes: [string, string, Outcome][] = [
    ['09-finished', say('panel.finished', { found: 3, loose: 4 }), { ...over, at: 'finished', found: 3 }],
    ['10-nothing', say('panel.nothing.title'), { ...over, at: 'finished' }],
    ['11-short', say('panel.short.title'), { ...over, at: 'short' }],
    ['12-full', say('panel.full.title'), { ...over, at: 'full' }],
  ];
  for (const [name, words, outcome] of outcomes) {
    await change({ recording: null, outcome });
    await look(panel, name, words);
  }
  await page.goto('chrome://version');
  await recorder.pressToolbar();
  await expect.poll(() => panel.text()).toContain(say('panel.first.title'));
  await panel.press(say('panel.record'));
  await look(panel, '13-unsupported', say('panel.unsupported.title'));
});
