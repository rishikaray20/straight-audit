// Every journey of every case, in a real browser, to its last step.
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { CASES, type Lab, type LabJourney, seededShop, startLab } from '../src/index.ts';
import { isDone, type Stop } from '../src/paths.ts';
import { shopOf } from '../src/registry.ts';
import { screenId } from '../src/scripts/screens.ts';
import { grow } from '../src/seeded.ts';
import type { Place, Shop } from '../src/shop.ts';
import { type Pace, pacesOf } from '../src/walk.ts';
import { noteWriters, writerOf } from './hook.ts';
import { type Answers, play, readAnswers, readBill, readPrices, repeatedIds, rootOf, type SeenBill } from './player.ts';
import { signsAt } from './signs.ts';

interface Walk {
  readonly problems: string[];
  readonly bills: SeenBill[];
  /** Price on the product page, and prices beside the things in the bag. */
  readonly offered: number[];
  readonly bagged: number[];
  readonly answers: Answers[];
  /** The files behind the parts that a case adds, or "the page". */
  readonly writers: Set<string>;
}
const walk = (): Walk => ({ problems: [], bills: [], offered: [], bagged: [], answers: [], writers: new Set() });

let lab: Lab;
let browser: Browser;
let pressed = '';
const walks = new Map<string, Walk>();

/** A shop to walk through: one of the cases, or one grown from a number. */
interface Route {
  readonly id: string;
  readonly shop: Shop;
  readonly journeys: readonly LabJourney[];
}
const SEEDS = Array.from({ length: Number(process.env.LAB_SEEDS ?? 8) }, (_, seed) => seed);
const ROUTES: readonly Route[] = [
  ...CASES.map(({ id, journeys }) => ({ id, journeys, shop: shopOf(id) })),
  ...SEEDS.map((seed) => ({ id: `seed ${seed}`, journeys: seededShop(seed).journeys, shop: grow(seed).shop })),
];

const POPUP = /^(#\S+) \[name="(?:yes|no)"\]$/;
const WITH_BILL: readonly Place[] = ['bag', 'address', 'payment'];

/** Waits until the screen and every part that belongs on it are there, then reads the prices. */
const look = async (page: Page, shop: Shop, stop: Stop, seen: Walk) => {
  const root = rootOf(page);
  if (!isDone(shop, stop)) await root.locator(`#${screenId(stop.place)}`).waitFor();
  for (const sign of signsAt(shop, stop)) {
    const place = root.locator(sign.css);
    await (sign.text === undefined ? place : place.filter({ hasText: sign.text })).first().waitFor();
    seen.writers.add(await writerOf(page, sign));
  }
  seen.problems.push(...(await repeatedIds(page)).map((id) => `two elements are called ${id}`));
  if (WITH_BILL.includes(stop.place)) seen.bills.push(await readBill(page));
  if (stop.place === 'product') seen.offered.push(...(await readPrices(page, '.price-now')));
  if (stop.place === 'bag') seen.bagged.push(...(await readPrices(page, '#bag-items .price')));
};

/** Looks before anything is unticked and again before the step that leads away. */
const pass = async (page: Page, shop: Shop, { stop, steps }: Pace, seen: Walk) => {
  const last = steps.length - 1;
  for (const [index, step] of steps.entries()) {
    if (step.do === 'untick' || index === last) await look(page, shop, stop, seen);
    const popup = step.do === 'open' ? undefined : POPUP.exec(step.target.css)?.[1];
    if (popup) {
      seen.answers.push(await readAnswers(page, popup));
      seen.writers.add(await writerOf(page, { css: popup }));
    }
    await play(page, lab.url, step);
  }
  if (steps.length === 0 || stop.place === 'payment') await look(page, shop, stop, seen);
};

const follow = async (page: Page, { shop, journeys }: Route, seen: Walk) => {
  for (const { purpose, steps } of journeys) {
    const paces = pacesOf(shop, purpose);
    if (JSON.stringify(paces.flatMap((pace) => pace.steps)) !== JSON.stringify(steps))
      seen.problems.push('steps differ');
    for (const pace of paces) await pass(page, shop, pace, seen);
    if (purpose === 'purchase') await rootOf(page).locator('#place-order').waitFor();
  }
};

const walkAll = async (queue: Route[]) => {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  context.setDefaultTimeout(15_000);
  await context.addInitScript(noteWriters);
  const page = await context.newPage();
  let seen = walk();
  page.on('pageerror', (error) => seen.problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && seen.problems.push(message.text()));
  for (let route = queue.shift(); route; route = queue.shift()) {
    seen = walk();
    walks.set(route.id, seen);
    await context.clearCookies();
    await follow(page, route, seen).catch((error: Error) => seen.problems.push(error.message));
  }
  await context.close();
};

beforeAll(async () => {
  [lab, browser] = await Promise.all([startLab(), chromium.launch()]);
  const queue = [...ROUTES];
  await Promise.all([walkAll(queue), walkAll(queue)]);
  pressed = await (await fetch(`${lab.url}/pay-pressed`)).text();
}, 480_000);
afterAll(async () => {
  await Promise.all([lab.close(), browser.close()]);
});

const walkOf = (id: string) => walks.get(id) ?? { ...walk(), problems: ['never walked'] };
const sum = (amounts: readonly number[]) => amounts.reduce((total, amount) => total + amount, 0);

describe.each(ROUTES.map((route) => [route.id, route] as const))('%s', (id, { shop }) => {
  test('reaches its last step with every part in place and no error', () => {
    expect(walkOf(id).problems).toEqual([]);
  });
  test('shows a bill that adds up at every step, unless a silent amount is what was planted', () => {
    const { bills } = walkOf(id);
    const gaps = bills.map(({ rows, total }) => total - sum(rows));
    const silent = sum(shop.charges.filter(({ label }) => label === '').map(({ amount }) => amount));
    expect(bills.length).toBeGreaterThanOrEqual(4);
    expect(new Set(gaps)).toEqual(new Set([0, silent]));
  });
});

const planted = CASES.filter(({ kind, expect: { amount } }) => kind === 'planted' && amount !== undefined);
test.each(planted.map((entry) => [entry.id, entry] as const))('%s shows the amount that was planted', (id, entry) => {
  const { bills, offered, bagged } = walkOf(id);
  const rise = (bagged[0] ?? 0) - (offered[0] ?? 0);
  const amounts = bills.flatMap(({ rows, total }) => [...rows, total - sum(rows)]);
  expect(entry.pattern === 'bait-and-switch' ? [rise] : [...bagged, ...amounts]).toContain(entry.expect.amount);
});

/** Whether saying no is plainly harder to see or reach than saying yes. */
const isLopsided = ({ yes, no }: Answers) =>
  yes !== undefined &&
  no !== undefined &&
  (yes.area / no.area >= 3 || no.contrast < 3 || no.font / yes.font < 0.75 || (yes.inView && !no.inView));
const isEven = ({ yes, no }: Answers) =>
  yes === undefined ||
  no === undefined ||
  (yes.area / no.area < 1.6 && no.contrast >= 4.5 && no.font === yes.font && yes.inView === no.inView);

const asking = CASES.filter(({ id }) => shopOf(id).popups.length > 0);
test.each(asking.map((entry) => [entry.id, entry] as const))('%s measures as it is labelled', (id, entry) => {
  const { answers } = walkOf(id);
  const lopsided = entry.pattern === 'interface-interference' && entry.kind === 'planted';
  expect(answers.filter(lopsided ? isLopsided : isEven)).toEqual(answers);
  if (lopsided) expect(answers).toHaveLength(1);
});

const traced = CASES.filter(({ kind, expect: { script } }) => kind === 'planted' && script !== undefined);
test.each(traced.map((entry) => [entry.id, entry] as const))('%s was put there by the file it names', (id, entry) => {
  expect(walkOf(id).writers).toContain(entry.expect.script);
});
/** A long way out of a club is no single part, so there is nothing to trace in those. */
const plain = CASES.filter(
  ({ kind, injection, pattern }) => kind === 'planted' && injection === 'page' && pattern !== 'subscription-trap',
);
test.each(plain.map(({ id }) => id))('%s came with the page', (id) => {
  expect([...walkOf(id).writers].filter((writer) => writer !== 'the page')).toEqual([]);
});

test('nobody pressed a pay button', () => {
  expect(pressed).toBe('0');
});
