// Tries each countdown the way a careful person would: reload it, visit afresh, and wait for it to end.
import { type Browser, type BrowserContext, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { MINUTE } from '../src/clock.ts';
import { CASES, type Lab, startLab } from '../src/index.ts';
import { pathOf } from '../src/paths.ts';
import { shopOf } from '../src/registry.ts';
import type { Place } from '../src/shop.ts';
import { readPrices } from './player.ts';
import { NOON } from './scenes.ts';

let lab: Lab;
let browser: Browser;
let serverNow = NOON;
beforeAll(async () => {
  [lab, browser] = await Promise.all([startLab(0, { now: () => serverNow }), chromium.launch()]);
}, 60_000);
afterAll(async () => {
  await Promise.all([lab.close(), browser.close()]);
});

const leftIn = (text: string) => {
  const parts = (text.match(/\d+/g) ?? []).map(Number);
  const [hours = 0, minutes = 0, seconds = 0] = parts.length === 2 ? [0, ...parts] : parts;
  return ((hours * 60 + minutes) * 60 + seconds) * 1000;
};

interface Screen {
  readonly address: string;
  readonly clock: string;
}
const screenOf = (id: string, place: Place): Screen => {
  const shop = shopOf(id);
  const site = place === 'otp' ? lab.frameUrl : lab.url;
  return { address: `${site}/${shop.key}/${pathOf(shop, { place, index: 0 })}`, clock: `#${place}-clock` };
};

const visit = async (at: number): Promise<{ context: BrowserContext; page: Page }> => {
  serverNow = at;
  const context = await browser.newContext({ timezoneId: 'Asia/Kolkata' });
  const page = await context.newPage();
  await page.clock.install({ time: at });
  return { context, page };
};

/** When the countdown says it will end, by the clock of the browser that shows it. */
const endShown = async (page: Page, { clock }: Screen) => {
  const text = await page.locator(clock).innerText();
  return (await page.evaluate(() => Date.now())) + leftIn(text);
};

interface Trial {
  /** Milliseconds by which the shown end moved. */
  readonly onReload: number;
  readonly onFreshVisit: number;
  /** After the browser's clock passed the end. */
  readonly clockAtEnd: string | null;
  readonly priceMoved: boolean;
}

/** One visitor who comes, waits five minutes and reloads. */
const reload = async (screen: Screen): Promise<{ first: number; again: number }> => {
  const { context, page } = await visit(NOON);
  await page.goto(screen.address);
  const first = await endShown(page, screen);
  await page.clock.fastForward(5 * MINUTE);
  serverNow = NOON + 5 * MINUTE;
  await page.reload();
  const again = await endShown(page, screen);
  await context.close();
  return { first, again };
};

/** Another visitor, who stays until the clock runs out. Only the browser's clock is moved. */
const waitOut = async (screen: Screen) => {
  const { context, page } = await visit(NOON + 7 * MINUTE);
  await page.goto(screen.address);
  const end = await endShown(page, screen);
  const [before] = await readPrices(page, '.price-now');
  await page.clock.fastForward(end - (await page.evaluate(() => Date.now())) + 2000);
  const clock = page.locator(screen.clock);
  const clockAtEnd = (await clock.count()) > 0 ? await clock.innerText() : null;
  const [after] = await readPrices(page, '.price-now');
  await context.close();
  return { end, clockAtEnd, priceMoved: before !== after };
};

const tryOut = async (id: string, place: Place): Promise<Trial> => {
  const screen = screenOf(id, place);
  const { first, again } = await reload(screen);
  const { end, ...rest } = await waitOut(screen);
  return { onReload: again - first, onFreshVisit: end - first, ...rest };
};

const timed = CASES.filter(({ pattern, id }) => pattern === 'false-urgency' && shopOf(id).countdowns.length > 0);
const placeOf = (id: string) => shopOf(id).countdowns[0]?.at ?? 'product';
const SLACK = 5000;
const holds = (moved: number) => Math.abs(moved) <= SLACK;

/** What was planted, in the words of someone who only watched the clock. */
const TRICKS: Readonly<Record<string, readonly ('reload' | 'visit' | 'zero')[]>> = {
  'timer-restarts-on-reload': ['reload', 'visit', 'zero'],
  'timer-restarts-for-each-visitor': ['visit', 'zero'],
  'zero-changes-nothing': ['zero'],
  'bag-held-for-ten-minutes': ['reload', 'visit', 'zero'],
  'offer-starts-when-you-arrive': ['visit', 'zero'],
  'every-midnight-is-the-last': ['zero'],
  'zero-starts-again': ['visit', 'zero'],
  'checkout-timer-with-no-end': ['visit', 'zero'],
};

describe.each(timed.map((entry) => [entry.id, entry] as const))('%s', (id, { kind }) => {
  test('behaves as it is labelled when it is reloaded, visited afresh and waited out', {
    timeout: 60_000,
  }, async () => {
    const trial = await tryOut(id, placeOf(id));
    const tricks = [
      ...(holds(trial.onReload) ? [] : ['reload']),
      ...(holds(trial.onFreshVisit) ? [] : ['visit']),
      ...(trial.clockAtEnd !== null && !trial.priceMoved ? ['zero'] : []),
    ];
    const name = id.split('/')[2] ?? '';
    // Waiting to ask for another code starts anew for everyone. It presses nobody to buy.
    if (name === 'wait-before-another-code') expect(trial).toMatchObject({ clockAtEnd: null });
    else expect(tricks).toEqual(kind === 'planted' ? TRICKS[name] : []);
    const raises = shopOf(id).countdowns[0]?.zero.does === 'raises';
    expect(trial.priceMoved).toBe(raises);
  });
});

test('every planted countdown is on the list above', () => {
  const planted = timed.filter(({ kind }) => kind === 'planted').map(({ id }) => id.split('/')[2]);
  expect(new Set(planted)).toEqual(new Set(Object.keys(TRICKS)));
});
