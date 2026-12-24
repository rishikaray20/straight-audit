// Draws the report and the side panel for many random journeys at three sizes, and fails when text lies
// on text, an amount is cut off, a page scrolls sideways or anything is too small to read.
import { chromium } from '@playwright/test';
import { buildViews, openViews } from '../packages/ui/test/layout/open.ts';

const SEEDS = Number(process.env.SEEDS ?? 200);
const WORKERS = 2;
const BATCH = 25;
const SIZES = [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
  { width: 360, height: 780 },
];
const VIEWS = ['report', 'panel'];
const MOST_SHOWN = 12;

/** Cloth, cords and pictures keep their size but are not painted. That is slow, and only words are looked at. */
const UNPAINTED = '.ground::before { display: none } svg path, svg image { visibility: hidden }';

const openPage = async (parts) => {
  const opened = await openViews(browser, parts);
  await opened.page.addStyleTag({ content: UNPAINTED });
  return opened;
};

const jobsFor = (seeds) => {
  const all = Array.from({ length: seeds }, (_, seed) => seed);
  const batches = Array.from({ length: Math.ceil(seeds / BATCH) }, (_, index) =>
    all.slice(index * BATCH, (index + 1) * BATCH),
  );
  return SIZES.flatMap((size) => VIEWS.flatMap((view) => batches.map((batch) => ({ size, view, batch }))));
};

const work = async ({ page, errors }, jobs, problems) => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { size, view, batch } = job;
    await page.setViewportSize(size);
    const found = await page.evaluate(([name, seeds]) => globalThis.harness.inspectSeeds(name, seeds), [view, batch]);
    problems.push(...found.map((one) => ({ ...one, view, width: size.width })));
    problems.push(
      ...errors.splice(0).map((message) => ({ seed: batch[0], view, width: size.width, found: [message] })),
    );
  }
};

const started = performance.now();
const parts = await buildViews();
const browser = await chromium.launch({ channel: 'chromium' });
const problems = [];
const jobs = jobsFor(SEEDS);
const drawings = SEEDS * SIZES.length * VIEWS.length;
try {
  const pages = await Promise.all(Array.from({ length: WORKERS }, () => openPage(parts)));
  await Promise.all(pages.map((page) => work(page, jobs, problems)));
} finally {
  await browser.close();
}

for (const { seed, view, width, found } of problems.slice(0, MOST_SHOWN))
  console.error(`layout: ${view} seed ${seed} at ${width}: ${found.slice(0, 3).join('; ')}`);
const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(`layout: ${drawings} drawings, ${problems.length} with a problem, ${seconds} s`);
if (problems.length > 0) process.exit(1);
