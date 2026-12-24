// Times every frame of each movement on the first page with the processor slowed down six times, at a
// desk and on a phone, and prints JSON. Needs a built site: node scripts/build.mjs first.
//   node packages/site/bench/frames.mjs [--rounds=3] [--slower=6] [--scenes]
// Each movement runs on its own in a fresh page. The time between two frames is the difference between
// the times the browser gives to requestAnimationFrame. The worst round is the one reported.
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serveSite } from '../scripts/serve.ts';

const option = (name, otherwise) =>
  Number(process.argv.find((argument) => argument.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise);
const ROUNDS = option('rounds', 3);
const SLOWER = option('slower', 6);
const SLOWEST_ALLOWED = 1000 / 24;
const MEDIAN_ALLOWED = 17.5;

const SIZES = [
  { name: '1366x768', viewport: { width: 1366, height: 768 } },
  { name: '390x844', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
];

const press = (page, role, name) => page.getByRole(role, { name }).first().dispatchEvent('click');

/** Starts collecting frame times in the page. `stop` gives them back. */
const startClock = (page) =>
  page.evaluate(() => {
    const times = [];
    let running = true;
    const tick = (now) => {
      times.push(now);
      if (running) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    globalThis.stopClock = () => {
      running = false;
      return times;
    };
  });

const framesFor = (page, ms) =>
  page.evaluate(
    (length) =>
      new Promise((resolve) => {
        const start = performance.now();
        const tick = (now) => (now - start < length ? requestAnimationFrame(tick) : resolve());
        requestAnimationFrame(tick);
      }),
    ms,
  );

/** Scrolls from one place to another in even steps, one for each frame, as a steady wheel would. */
const scrollOver = (page, from, to, ms) =>
  page.evaluate(
    ({ from, to, ms }) =>
      new Promise((resolve) => {
        const placeOf = ({ id, edge, share = 0 }) => {
          const { top, height } = document.querySelector(id).getBoundingClientRect();
          const at = scrollY + top + (edge === 'end' ? height - innerHeight : 0);
          return at + share * innerHeight;
        };
        const [first, last] = [placeOf(from), placeOf(to)];
        const start = performance.now();
        const tick = (now) => {
          const share = Math.min(1, Math.max(0, (now - start) / ms));
          scrollTo({ top: first + (last - first) * share, behavior: 'instant' });
          if (share < 1) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      }),
    { from, to, ms },
  );

const show = (page, id) =>
  page.evaluate((wanted) => document.querySelector(wanted).scrollIntoView({ behavior: 'instant' }), id);

const finishShopping = async (page) => {
  await page.getByRole('radio', { name: 'Payment' }).dispatchEvent('click');
  await page.getByRole('button', { name: 'Pull it straight' }).waitFor();
};

const TOUR = [
  { id: '#tour', edge: 'start' },
  { id: '#tour', edge: 'end' },
];
/** Each movement: what has to be there before it, and what is timed. */
const MOVEMENTS = [
  {
    name: 'pull',
    ready: (page) => show(page, '#thread'),
    move: async (page) => {
      await press(page, 'button', 'Pull it straight');
      await framesFor(page, 2600);
    },
  },
  {
    name: 'scroll tour',
    ready: (page) => show(page, '#tour'),
    move: (page) => scrollOver(page, ...TOUR, 5000),
  },
  {
    name: 'page opening',
    ready: (page) => page.evaluate(() => scrollTo(0, document.querySelector('#book').offsetTop - innerHeight)),
    move: (page) => scrollOver(page, { id: '#book', edge: 'start', share: -1 }, { id: '#book', edge: 'start' }, 1800),
  },
  {
    name: 'tabs',
    ready: (page) => show(page, '#book'),
    move: async (page) => {
      for (const name of [/^Loose/, /^Found/, /^Straight/, /^All/]) {
        await press(page, 'radio', name);
        await framesFor(page, 520);
      }
    },
  },
  {
    name: 'book closing',
    ready: (page) => show(page, '#book'),
    move: async (page) => {
      await press(page, 'button', 'Tie it up');
      await framesFor(page, 2600);
    },
  },
];

const round = (value) => Math.round(value * 10) / 10;
const summarise = (times) => {
  const gaps = times.slice(1).map((time, index) => time - times[index]);
  const sorted = gaps.toSorted((left, right) => left - right);
  return {
    frames: gaps.length,
    medianMs: round(sorted[Math.floor(sorted.length / 2)]),
    slowestMs: round(sorted.at(-1)),
    over30Ms: gaps.filter((gap) => gap > 30).length,
  };
};

const timeOnce = async (browser, address, { viewport, hasTouch, isMobile }, { ready, move }) => {
  const context = await browser.newContext({ viewport, hasTouch, isMobile });
  try {
    const page = await context.newPage();
    await page.goto(address);
    await page.locator('.price .amount').first().waitFor();
    await finishShopping(page);
    await ready(page);
    await framesFor(page, 1200);
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: SLOWER });
    await framesFor(page, 300);
    await startClock(page);
    await move(page);
    return summarise(await page.evaluate(() => globalThis.stopClock()));
  } finally {
    await context.close();
  }
};

const worse = (left, right) => (right.slowestMs > left.slowestMs ? right : left);

const timeSize = async (browser, address, size) => {
  const results = {};
  for (const movement of MOVEMENTS) {
    const rounds = [];
    for (let count = 0; count < ROUNDS; count++) rounds.push(await timeOnce(browser, address, size, movement));
    results[movement.name] = {
      ...rounds.reduce(worse),
      medianMs: Math.max(...rounds.map(({ medianMs }) => medianMs)),
      slowestOfEachRoundMs: rounds.map(({ slowestMs }) => slowestMs),
    };
  }
  return results;
};

const folder = process.argv.includes('--scenes') ? '../scenes/dist/' : '../dist/';
const site = await serveSite(fileURLToPath(new URL(folder, import.meta.url)));
const browser = await chromium.launch({ channel: 'chromium' });
try {
  const sizes = {};
  for (const size of SIZES) sizes[size.name] = await timeSize(browser, site.url, size);
  const missed = Object.entries(sizes).flatMap(([size, movements]) =>
    Object.entries(movements)
      .filter(([, { medianMs, slowestMs }]) => medianMs > MEDIAN_ALLOWED || slowestMs >= SLOWEST_ALLOWED)
      .map(([movement]) => `${movement} at ${size}`),
  );
  const machine = { processor: cpus()[0]?.model.trim(), cores: cpus().length, browser: browser.version() };
  const limits = { medianMs: MEDIAN_ALLOWED, slowestMs: round(SLOWEST_ALLOWED) };
  console.log(JSON.stringify({ machine, slower: SLOWER, rounds: ROUNDS, limits, sizes, missed }, null, 2));
  process.exitCode = missed.length > 0 ? 1 : 0;
} finally {
  await Promise.all([browser.close(), site.close()]);
}
