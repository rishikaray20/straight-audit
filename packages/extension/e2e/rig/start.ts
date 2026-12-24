// Works the panel by the words on it.
import { expect } from '@playwright/test';
import { say } from '@straight-audit/core/copy';
import { stepsAreIn } from './audit.ts';
import type { PanelDriver } from './panel.ts';
import type { Recorder } from './recorder.ts';

const MOVING = `document.getAnimations().filter(({ playState }) => playState === 'running').length`;
/** The cord moves for a moment after each change. */
export const isStill = (panel: PanelDriver) =>
  expect.poll(() => panel.evaluate<number>(MOVING), { message: 'the panel stands still' }).toBe(0);

/** The two presses that start a recording of the page that is open. */
export const startFromPanel = async (recorder: Recorder, panel: PanelDriver) => {
  const allow = say('panel.ask.allow', { site: new URL(recorder.page.url()).host });
  await panel.press(say('panel.record'));
  await expect.poll(() => panel.text()).toContain(allow);
  const loaded = recorder.page.waitForEvent('load');
  await panel.press(allow);
  await loaded;
  await stepsAreIn(recorder);
};
