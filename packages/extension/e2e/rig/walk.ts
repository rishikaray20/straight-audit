// Records a walk through the lab shop: starts it from the panel, and goes on only when each page is recorded.
import { expect } from '@playwright/test';
import type { Stage } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import type { Lab, LabJourney, LabStep } from '@straight-audit/lab';
import { finish, latestSigns, recordingOf, stepsAreIn } from './audit.ts';
import type { PanelDriver } from './panel.ts';
import type { Recorder } from './recorder.ts';
import { doStep, screensOf } from './shopper.ts';
import { startFromPanel } from './start.ts';

/** What the page a press leads to is, or asks for. The partner of the one-tap shop asks for a phone first. */
const LEADS_TO: Readonly<Record<string, string>> = {
  '#add-to-bag': 'cart',
  '#checkout': 'phone',
  '#send-code': 'otp',
  '#verify-code': 'address',
  '#to-payment': 'payment',
};

/** The first step only opens the page, and starting a recording has opened it already. */
const stepsAfterOpening = ({ steps }: LabJourney): readonly LabStep[] => steps.slice(1);

export const createWalker = (recorder: Recorder, lab: Pick<Lab, 'url' | 'frameUrl'>) => {
  const { page } = recorder;
  const allowFrame = (panel: PanelDriver) => panel.press(say('panel.ask.allow', { site: new URL(lab.frameUrl).host }));

  const walkScreen = async (screen: readonly LabStep[], panel: PanelDriver) => {
    for (const step of screen) await doStep(page, lab.url, step);
    const last = screen.at(-1);
    const button = last?.do === 'click' ? last.target.css : '';
    if (button === '#checkout' && page.frames().length > 1) await allowFrame(panel);
    const next = LEADS_TO[button];
    if (next) await expect.poll(() => latestSigns(recorder), { message: `${next} is recorded` }).toContain(next);
    await stepsAreIn(recorder);
  };

  /** How much was done so far, and how much of it waits for a page to be put with. */
  const deeds = async () => {
    const stored = (await recorder.kept()).tables.steps as { actions: unknown[] }[];
    const waiting = (await recordingOf(recorder))?.pending.length ?? 0;
    return { waiting, all: waiting + stored.reduce((sum, { actions }) => sum + actions.length, 0) };
  };

  return {
    start: async ({ start }: LabJourney): Promise<PanelDriver> => {
      // The report of an earlier journey opens in a tab of its own.
      await page.bringToFront();
      await page.goto(lab.url + start);
      const panel = await recorder.pressToolbar();
      await startFromPanel(recorder, panel);
      return panel;
    },
    walk: async (journey: LabJourney, panel: PanelDriver) => {
      for (const screen of screensOf({ ...journey, steps: [...stepsAfterOpening(journey)] }))
        await walkScreen(screen, panel);
    },
    /** One thing at a time, for journeys whose pages have no names to wait for. */
    walkSlowly: async (journey: LabJourney) => {
      for (const step of stepsAfterOpening(journey)) {
        const { all } = await deeds();
        await doStep(page, lab.url, step);
        // Something typed counts once the field is left, which is at the next press.
        if (step.do !== 'fill') await expect.poll(async () => (await deeds()).all).toBeGreaterThan(all);
        // A press leads somewhere, and is kept with the page it led to. An offer that was sent away leaves the
        // page or comes back, and a person sees which before the next press.
        if (step.do === 'click' || step.do === 'dismiss')
          await expect.poll(async () => (await deeds()).waiting).toBe(0);
        await stepsAreIn(recorder);
      }
    },
    /** Every press as soon as its button is there, before the page has settled. */
    walkHastily: async (journey: LabJourney, last: Stage) => {
      for (const step of stepsAfterOpening(journey)) await doStep(page, lab.url, step);
      await expect.poll(() => latestSigns(recorder), { message: `${last} is recorded` }).toContain(last);
      await stepsAreIn(recorder);
    },
    finish: (panel: PanelDriver) => finish(recorder, panel),
  };
};
