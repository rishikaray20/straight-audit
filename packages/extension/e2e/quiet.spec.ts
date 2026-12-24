// A shop must not notice that it is recorded, and nobody else may hear of it.
import { expect, type Page, test } from '@playwright/test';
import { say } from '@straight-audit/core/copy';
import { CASES, type Lab, type LabCase, STYLES, startLab } from '@straight-audit/lab';
import { finish, latestSigns, startOn, stepsAreIn } from './rig/audit.ts';
import type { PanelDriver } from './rig/panel.ts';
import { startProxy } from './rig/proxy.ts';
import { openRecorder, type Recorder } from './rig/recorder.ts';
import { checkoutIn, doStep, screensOf } from './rig/shopper.ts';

let lab: Lab;
test.beforeAll(async () => {
  lab = await startLab();
});
test.afterAll(() => lab.close());

/** The page writes down all it can notice, before anything of the extension could be in it. */
const keepDiary = () => {
  const diary: string[] = [];
  Object.defineProperty(window, 'diary', { value: diary, enumerable: false });
  const nameOf = (target: EventTarget | null) =>
    target instanceof Element ? `${target.tagName}#${target.id}.${target.getAttribute('name') ?? ''}` : 'page';
  for (const name of [
    ...['pointerdown', 'mousedown', 'focusin', 'focusout', 'pointerup', 'mouseup', 'click', 'keydown'],
    ...['beforeinput', 'input', 'change', 'submit', 'popstate', 'DOMContentLoaded', 'load', 'error', 'message'],
  ])
    addEventListener(name, (event) => diary.push(`${name} ${nameOf(event.target)} ${event.defaultPrevented}`), true);
};

interface Seen {
  readonly html: string;
  readonly bill: string;
  readonly diary: readonly string[];
  readonly globals: readonly string[];
}

/** Digits of a countdown change by themselves, so they are left out. The amounts are compared one by one. */
const readScreen = async (page: Page): Promise<Seen> => {
  const seen = () => ({
    html: document.documentElement.outerHTML.replace(/\d+:\d+(?::\d+)?/g, '#'),
    bill: document.querySelector('#summary')?.textContent ?? '',
    diary: [...(window as unknown as { diary: string[] }).diary],
    globals: Object.getOwnPropertyNames(window).toSorted(),
  });
  const inside = page.frames().find((frame) => frame.name() === 'fast-checkout');
  return inside ? inside.evaluate(seen) : page.evaluate(seen);
};

const caseFor = (style: LabCase['style']) => {
  const found = CASES.find((one) => one.style === style && one.pattern === 'drip-pricing' && one.kind === 'planted');
  const journey = found?.journeys[0];
  if (!journey) throw new Error(`The lab has no journey in the style ${style}.`);
  return journey;
};

type Meanwhile = (page: Page, leads: string) => Promise<void>;

const LEADS_ON = new Set(['#checkout', '#to-payment']);

/** The same journey, with something else going on between the screens. */
const shop = async (page: Page, style: LabCase['style'], meanwhile: Meanwhile): Promise<Seen[]> => {
  const journey = caseFor(style);
  const screens: Seen[] = [];
  for (const screen of screensOf({ ...journey, steps: journey.steps.slice(1) })) {
    for (const step of screen) await doStep(page, lab.url, step);
    const last = screen.at(-1);
    const leads = last?.do === 'click' ? last.target.css : '';
    // These two draw the next step by script and may load nothing, so the button that led on has to be gone.
    if (LEADS_ON.has(leads) && (style === 'spa' || style === 'drawer'))
      await expect(page.locator(leads)).toHaveCount(0);
    await meanwhile(page, leads);
    await expect(checkoutIn(page).locator('#summary .bill, h1').first()).toBeVisible();
    screens.push(await readScreen(page));
  }
  return screens;
};

const settled: Meanwhile = async (page) => {
  // Late scripts have added what they add once the page asks for nothing more.
  await page.waitForLoadState('networkidle');
};

const whileRecording =
  (recorder: Recorder, panel: PanelDriver): Meanwhile =>
  async (page, leads) => {
    await settled(page, leads);
    if (leads === '#checkout' && page.frames().length > 1)
      await panel.press(say('panel.ask.allow', { site: new URL(lab.frameUrl).host }));
    if (leads === '#to-payment') await expect.poll(() => latestSigns(recorder)).toContain('payment');
    await stepsAreIn(recorder);
  };

/**
 * What the browser asks for by itself, at moments of its own: hints for filling in forms, and its own files.
 * Both were seen in the walk that is not recorded. Every other line has to be the same both times.
 */
const BY_THE_BROWSER = ['CONNECT content-autofill.googleapis.com:443', 'CONNECT redirector.gvt1.com:443'];
const askedIn = (lines: readonly string[]) => lines.filter((line) => !BY_THE_BROWSER.includes(line)).toSorted();

for (const style of STYLES)
  test(`${style}: recorded or not, the shop shows and does the same, and nobody else is asked for anything`, async () => {
    test.setTimeout(120_000);
    const proxy = await startProxy();
    const recorder = await openRecorder({ proxy: proxy.address });
    try {
      const { page, context } = recorder;
      await context.addInitScript(keepDiary);
      const start = lab.url + caseFor(style).start;
      const network = await context.newCDPSession(page);
      /** Both walks begin as a stranger would, so both have to fetch every file. */
      const openAsStranger = async () => {
        await context.clearCookies();
        await network.send('Network.clearBrowserCache');
        await page.goto(start);
      };
      await openAsStranger();
      // Open both times, so that the page is as wide.
      await recorder.pressToolbar();
      await page.reload();
      const alone = await shop(page, style, settled);
      const askedAlone = askedIn(proxy.take());
      expect(askedAlone.length).toBeGreaterThan(5);
      expect(alone.length).toBeGreaterThanOrEqual(3);

      await openAsStranger();
      const panel = await startOn(recorder, page);
      const recorded = await shop(page, style, whileRecording(recorder, panel));
      await finish(recorder, panel);
      await expect.poll(() => context.pages().length).toBe(2);

      for (const [index, seen] of recorded.entries()) expect(seen, `screen ${index + 1}`).toEqual(alone[index]);
      expect(recorded).toHaveLength(alone.length);
      expect(askedIn(proxy.take())).toEqual(askedAlone);
    } finally {
      await recorder.close();
      await proxy.close();
    }
  });
