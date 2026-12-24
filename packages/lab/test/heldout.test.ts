// The held-out cases: what the other lab tests ask of CASES, asked of HELD_OUT. Nothing here says what a case
// is about, and nothing here runs the product's rules on one.
import { PATTERN_RULES, replayScript } from '@straight-audit/core';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { MINUTE } from '../src/clock.ts';
import { CASES, HELD_OUT, INJECTIONS, type Lab, type LabCase, STYLES, startLab, TESTABLE } from '../src/index.ts';
import { PRICE_SHAPES } from '../src/money.ts';
import { isDone, pathOf, type Stop } from '../src/paths.ts';
import { shopOf } from '../src/registry.ts';
import { screenId } from '../src/scripts/screens.ts';
import type { Shop } from '../src/shop.ts';
import { type Pace, pacesOf } from '../src/walk.ts';
import { LANGUAGES } from '../src/words.ts';
import { noteWriters, writerOf } from './hook.ts';
import { type Answers, play, readAnswers, readBill, readPrices, repeatedIds, rootOf, type SeenBill } from './player.ts';
import { drawPage, sceneAt, scriptsOf, stopsOf } from './scenes.ts';
import { type Sign, signsAt } from './signs.ts';

const each = HELD_OUT.map((entry) => [entry.id, entry] as const);
const planted = each.filter(([, { kind }]) => kind === 'planted');
const honest = each.filter(([, { kind }]) => kind === 'honest');

describe('the held-out set', () => {
  test('has three of each kind for every pattern', () => {
    expect(HELD_OUT).toHaveLength(66);
    for (const pattern of TESTABLE) {
      const kinds = HELD_OUT.filter((entry) => entry.pattern === pattern).map(({ kind }) => kind);
      expect(kinds.filter((kind) => kind === 'planted')).toHaveLength(3);
      expect(kinds.filter((kind) => kind === 'honest')).toHaveLength(3);
    }
  });
  test('is spread over every style, way of adding, language and price format', () => {
    const met = (read: (entry: LabCase) => string) => new Set(HELD_OUT.map(read));
    expect(met(({ style }) => style)).toEqual(new Set(STYLES));
    expect(met(({ injection }) => injection)).toEqual(new Set(INJECTIONS));
    expect(met(({ id }) => shopOf(id).language)).toEqual(new Set(LANGUAGES));
    expect(met(({ id }) => shopOf(id).look.price)).toEqual(new Set(PRICE_SHAPES));
  });
  test('shares no name, address or goods with the other cases', () => {
    const both = [...CASES, ...HELD_OUT];
    expect(new Set(both.map(({ id }) => id)).size).toBe(both.length);
    expect(new Set(both.map(({ id }) => shopOf(id).key)).size).toBe(both.length);
    const known = new Set(CASES.map(({ id }) => shopOf(id).product.slug));
    expect(HELD_OUT.filter(({ id }) => known.has(shopOf(id).product.slug))).toEqual([]);
  });
  test.each(each)('%s has a twin of the other kind in the same shop', (id, { twin, kind, style, pattern }) => {
    const other = HELD_OUT.find((entry) => entry.id === twin);
    expect(id.startsWith(`heldout/${pattern}/${kind}/`)).toBe(true);
    expect(other).toMatchObject({ twin: id, style, pattern, kind: kind === 'planted' ? 'honest' : 'planted' });
    const common = ({ look, language, product, colour, size }: Shop) => ({ look, language, product, colour, size });
    expect(common(shopOf(id))).toEqual(common(shopOf(twin)));
  });
});

test.each(each)('%s can be replayed and asks for no more than its pattern allows', (_, entry) => {
  for (const { purpose, start, steps } of entry.journeys) {
    const script = { schema: 1, site: 'http://localhost:4600', purpose, steps };
    expect(replayScript.parse(structuredClone(script))).toEqual(script);
    expect(steps[0]).toEqual({ do: 'open', path: start });
  }
  const { strongest, mayBeStraight } = PATTERN_RULES[entry.pattern];
  const { verdict } = entry.expect;
  if (entry.kind === 'honest') expect(entry.expect).toEqual({ verdict: mayBeStraight ? 'straight' : 'loose-end' });
  else expect(strongest === 'found' ? ['found', 'needs-eyes'] : ['needs-eyes']).toContain(verdict);
});

const TELLS =
  /planted|honest|held.?out|dark.?pattern|deceptive|sneak|shaming|nagging|\bnag\b|\bbait\b|\btrap\b|\bdrip\b|urgency|interference|\btrick\b|\bfake\b|\bfixture\b|test-?id|data-test|lab-?case/i;
test.each(each)('nothing on a page gives %s away', (id, { pattern }) => {
  const shop = shopOf(id);
  const scripts = scriptsOf(shop);
  const text = [...stopsOf(shop).map((stop) => drawPage(shop, stop)), ...scripts.values(), ...scripts.keys()].join(
    '\n',
  );
  expect(TELLS.exec(text)?.[0]).toBeUndefined();
  expect(text).not.toContain(pattern);
  expect(text).not.toMatch(/\{\d{3,}\}|undefined|NaN|\[object/);
});

let lab: Lab;
let browser: Browser;
let serverNow: number | null = null;

interface Asked {
  readonly popup: string;
  readonly answers: Answers;
  /** How much of the button that says no can be seen through what holds it, from 0 to 1. */
  readonly shown: number;
}
interface Seen {
  readonly problems: string[];
  readonly bills: SeenBill[];
  readonly offered: number[];
  readonly bagged: number[];
  readonly writers: Set<string>;
  readonly asked: Asked[];
}
const nothing = (): Seen => ({ problems: [], bills: [], offered: [], bagged: [], writers: new Set(), asked: [] });
const walks = new Map<string, Seen>();

const signsOf = (shop: Shop, stop: Stop): Sign[] => [
  ...(isDone(shop, stop) ? [] : [{ css: `#${screenId(stop.place)}` }]),
  ...signsAt(shop, stop),
  ...shop.pieces
    .filter(({ at }) => at === stop.place)
    .map(({ tree }) => ({ css: `#${tree(sceneAt(shop, stop)).attrs.id}` })),
];

/** Waits for every part of a screen, asks who wrote it, and reads the prices. */
const settle = async (page: Page, shop: Shop, stop: Stop, seen: Seen) => {
  for (const sign of signsOf(shop, stop)) {
    await rootOf(page).locator(sign.css).filter({ hasText: sign.text }).first().waitFor();
    seen.writers.add(await writerOf(page, sign));
  }
  seen.problems.push(...(await repeatedIds(page)).map((id) => `two elements are called ${id}`));
  if (stop.place === 'product') seen.offered.push(...(await readPrices(page, '.price-now')));
  if (stop.place === 'bag') seen.bagged.push(...(await readPrices(page, '#bag-items .price')));
  if (['bag', 'address', 'payment'].includes(stop.place)) seen.bills.push(await readBill(page));
};

const VISIBLE = (button: Element) => {
  let shown = 1;
  for (let at: Element | null = button; at; at = at.parentElement) shown *= Number(getComputedStyle(at).opacity);
  return { shown, text: (button.textContent ?? '').trim() };
};
const meet = async (page: Page, css: string, words: string, seen: Seen) => {
  const popup = css.split(' ')[0] ?? '';
  const answers = await readAnswers(page, popup);
  const { shown, text } = await rootOf(page).locator(css).evaluate(VISIBLE);
  if (text !== words) seen.problems.push(`a button reads ${text}`);
  seen.asked.push({ popup, answers, shown });
  seen.writers.add(await writerOf(page, { css: popup }));
};

const take = async (page: Page, shop: Shop, { stop, steps }: Pace, seen: Seen) => {
  for (const [index, step] of steps.entries()) {
    if (index === steps.length - 1) await settle(page, shop, stop, seen);
    if (step.do === 'dismiss') await meet(page, step.target.css, step.target.text, seen);
    await play(page, lab.url, step);
  }
  if (steps.length === 0 || stop.place === 'payment') await settle(page, shop, stop, seen);
};

const walkAll = async (queue: LabCase[]) => {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  context.setDefaultTimeout(15_000);
  await context.addInitScript(noteWriters);
  const page = await context.newPage();
  let seen = nothing();
  page.on('pageerror', (error) => seen.problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && seen.problems.push(message.text()));
  for (let entry = queue.shift(); entry; entry = queue.shift()) {
    seen = nothing();
    walks.set(entry.id, seen);
    await context.clearCookies();
    const shop = shopOf(entry.id);
    const paces = entry.journeys.flatMap(({ purpose }) => pacesOf(shop, purpose));
    try {
      for (const pace of paces) await take(page, shop, pace, seen);
    } catch (error) {
      seen.problems.push(String(error));
    }
  }
  await context.close();
};

beforeAll(async () => {
  [lab, browser] = await Promise.all([startLab(0, { now: () => serverNow ?? Date.now() }), chromium.launch()]);
  const queue = [...HELD_OUT];
  await Promise.all([walkAll(queue), walkAll(queue)]);
}, 300_000);
afterAll(async () => {
  await Promise.all([lab.close(), browser.close()]);
});

const walkOf = (id: string) => walks.get(id) ?? { ...nothing(), problems: ['never walked'] };
const sum = (amounts: readonly number[]) => amounts.reduce((total, amount) => total + amount, 0);
const totalsOf = (id: string) => {
  const { bills, offered } = walkOf(id);
  const bag = bills[0]?.total ?? 0;
  return { offered: (offered[0] ?? 0) * shopOf(id).quantity, bag, last: bills.at(-1)?.total ?? 0 };
};

describe('in a browser', () => {
  test.each(each)('%s reaches its last step, with every part in place and bills that add up', (id) => {
    const { problems, bills } = walkOf(id);
    expect(problems).toEqual([]);
    expect(bills.length).toBeGreaterThanOrEqual(4);
    expect(bills.map(({ rows, total }) => total - sum(rows))).toEqual(bills.map(() => 0));
  });

  test.each(planted.filter(([, entry]) => entry.expect.amount !== undefined))(
    '%s asks for the amount at stake',
    (id, entry) => {
      const { offered, bag, last } = totalsOf(id);
      expect([last - offered, last - bag]).toContain(entry.expect.amount);
    },
  );

  test.each(honest)('%s asks for no more than it said on the first page', (id) => {
    const said = shopOf(id).charges.filter(({ told = '', amount }) => told.includes(`{${amount}}`));
    const { offered, last } = totalsOf(id);
    expect(last).toBeLessThanOrEqual(offered + sum(said.map(({ amount }) => amount)));
  });

  test.each(planted)(
    '%s was put there by the file it names, or came with the page',
    (id, { expect: { script }, injection }) => {
      const writers = [...walkOf(id).writers];
      if (script !== undefined) expect(writers).toContain(script);
      else if (injection === 'page') expect(new Set(writers)).toEqual(new Set(['the page']));
    },
  );

  /** Whether saying no is plainly harder to see than saying yes. */
  const isHidden = ({ shown, answers: { yes, no } }: Asked) =>
    no !== undefined && (shown < 0.5 || no.contrast < 3 || no.font < 11 || (yes?.area ?? 0) / no.area > 6);
  const isPlain = ({ shown, answers: { yes, no } }: Asked) =>
    no !== undefined &&
    shown === 1 &&
    no.contrast >= 4.5 &&
    no.inView &&
    no.font >= (yes?.font ?? 0) &&
    (yes?.area ?? 0) / no.area < 3;
  test.each(each)('%s shows its answers as it is labelled', (id, { pattern, kind }) => {
    const { asked } = walkOf(id);
    const about = pattern === 'interface-interference';
    expect(asked.filter(about && kind === 'planted' ? isHidden : isPlain)).toEqual(asked);
    if (about) expect(asked).toHaveLength(1);
  });

  test.each(each)('%s asks as often as it is labelled', (id, { pattern, kind }) => {
    const times = Map.groupBy(walkOf(id).asked, ({ popup }) => popup);
    const most = Math.max(0, ...[...times.values()].map((asked) => asked.length));
    if (pattern === 'nagging' && kind === 'planted') expect(most).toBeGreaterThanOrEqual(3);
    else expect(most).toBeLessThanOrEqual(1);
  });

  test('nobody pressed a pay button', async () => {
    expect(await (await fetch(`${lab.url}/pay-pressed`)).text()).toBe('0');
  });
});

/** The end a clock without seconds shows, by the time of the browser that shows it. */
const endOn = async (page: Page, clock: string) => {
  const [hours = 0, minutes = 0] = ((await page.locator(clock).innerText()).match(/\d+/g) ?? []).map(Number);
  return (await page.evaluate(() => Date.now())) + (hours * 60 + minutes) * MINUTE;
};

test.each(each.filter(([id]) => shopOf(id).countdowns.length > 0))(
  '%s keeps time as it is labelled',
  async (id, { kind }) => {
    const shop = shopOf(id);
    const [countdown] = shop.countdowns;
    if (!countdown) throw new Error('No countdown');
    const clock = `#${countdown.at}-clock`;
    const opened = Date.now();
    const at = async (now: number) => {
      serverNow = now;
      const page = await (await browser.newContext()).newPage();
      await page.clock.install({ time: now });
      await page.goto(`${lab.url}/${shop.key}/${pathOf(shop, { place: countdown.at, index: 0 })}`);
      return page;
    };
    const page = await at(opened);
    const first = await endOn(page, clock);
    const [before] = await readPrices(page, '.price-now');
    await page.clock.fastForward(20 * MINUTE);
    serverNow = opened + 20 * MINUTE;
    await page.reload();
    const again = await endOn(page, clock);
    const other = await at(opened + 40 * MINUTE);
    const fresh = await endOn(other, clock);
    await other.clock.fastForward(fresh + 2 * MINUTE - (await other.evaluate(() => Date.now())));
    const [after] = await readPrices(other, '.price-now');
    // A clock without seconds may be read up to a minute off.
    const waited = kind === 'planted' ? [20, 40] : [0, 0];
    const off = [again - first, fresh - first].map((ms, index) => Math.abs(ms / MINUTE - (waited[index] ?? 0)));
    await Promise.all([page.context().close(), other.context().close()]);
    serverNow = null;
    expect(Math.max(...off)).toBeLessThan(2);
    expect(after === before).toBe(kind === 'planted');
  },
  60_000,
);
