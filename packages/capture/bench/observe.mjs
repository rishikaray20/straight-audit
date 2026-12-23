// Measures one observation of a 5,000-element shop page against a floor: a bare walk that reads one
// rectangle for each element with text. Prints JSON. Run `node scripts/build.mjs` first.
// Wall time is what a page would feel. Processor time leaves out the time other programs took, so it is
// the one to compare on a busy machine.
import { chromium } from '@playwright/test';
import { shopPage } from './shop-page.mjs';

const RUNS = 25;
const WARM_UPS = 3;
const ELEMENTS = 5000;

/** Runs in the page. */
const prepare = () => {
  const floor = () => {
    const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    let width = 0;
    while (walker.nextNode()) {
      const { parentElement } = walker.currentNode;
      if (seen.has(parentElement) || !walker.currentNode.data.trim()) continue;
      seen.add(parentElement);
      width += parentElement.getBoundingClientRect().width;
    }
    return width;
  };
  const snapshot = () =>
    straightAudit.snapshot({ seq: 0, host: 'runner', visit: 'v1', at: '2026-12-23T10:00:00.000Z' });
  const time = (work) => {
    const start = performance.now();
    work();
    return performance.now() - start;
  };
  globalThis.bench = {
    // Styles are clean before every sample, as they are when the page has been quiet for a while.
    settle(run) {
      document.body.style.setProperty('--run', String(run));
      document.body.getBoundingClientRect();
    },
    nothing: () => time(() => undefined),
    floor: () => time(floor),
    snapshot: () => time(snapshot),
    count() {
      const { rows, controls } = snapshot();
      return { elements: document.querySelectorAll('*').length, rows: rows.length, controls: controls.length };
    },
  };
};

const round = (value) => Math.round(value * 100) / 100;
const summary = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  return { median: round(sorted[Math.floor(sorted.length / 2)]), min: round(sorted[0]), max: round(sorted.at(-1)) };
};
const compare = (samples) => {
  const floor = summary(samples.floor);
  const snapshot = summary(samples.snapshot);
  return { floor, snapshot, ratio: round(snapshot.median / floor.median) };
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await page.addInitScript({ path: 'packages/capture/dist/page.js' });
await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: shopPage(ELEMENTS) }));
await page.goto('https://shop.example.in/products');
await page.evaluate(prepare);
const session = await page.context().newCDPSession(page);
await session.send('Performance.enable', { timeDomain: 'threadTicks' });

const threadTime = async () => {
  const { metrics } = await session.send('Performance.getMetrics');
  return metrics.find(({ name }) => name === 'ThreadTime').value * 1000;
};
const sample = async (name) => {
  const before = await threadTime();
  const { result } = await session.send('Runtime.evaluate', { expression: `bench.${name}()` });
  return { wall: result.value, processor: (await threadTime()) - before };
};

const wall = { floor: [], snapshot: [] };
const processor = { floor: [], snapshot: [] };
// One after the other, so that both meet the same machine.
for (let run = 0; run < RUNS + WARM_UPS; run += 1) {
  for (const name of ['floor', 'snapshot']) {
    await page.evaluate((at) => bench.settle(at), run);
    const asking = await sample('nothing');
    const taken = await sample(name);
    if (run < WARM_UPS) continue;
    wall[name].push(taken.wall);
    processor[name].push(taken.processor - asking.processor);
  }
}
const count = await page.evaluate(() => bench.count());
await browser.close();

const result = { unit: 'ms', runs: RUNS, ...count, target: 4, wall: compare(wall), processor: compare(processor) };
console.log(JSON.stringify(result, null, 2));
