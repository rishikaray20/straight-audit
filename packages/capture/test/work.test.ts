// Holds the cost of a look to what it does, never to how long it takes: one walk of each tree, and at
// most one rectangle and one style for each element.
import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

const CARD =
  '<li><a href="/p"><h3>Kurta</h3></a><p><span>₹1,299</span> <del>₹1,999</del></p><button>Add to bag</button></li>';
const PAGE = `<ul>${CARD.repeat(60)}</ul><div><p>Delivery ₹49</p><p>Total ₹49</p></div><p>Only 2 left</p>`;

/** The getters are taken when the module loads, so the counters have to be there before that. */
const countWork = async (html: string) => {
  vi.resetModules();
  const walks = vi.spyOn(Document.prototype, 'createTreeWalker');
  const boxes = vi.spyOn(Element.prototype, 'getBoundingClientRect');
  const styles = vi.spyOn(window, 'getComputedStyle');
  const { installAttribution, takeSnapshot } = await import('../src/index.ts');
  document.body.innerHTML = html;
  for (const spy of [walks, boxes, styles]) spy.mockClear();
  const attribution = installAttribution(window);
  const seen = takeSnapshot({
    ...{ doc: document, attribution, seq: 0, host: 'demo', visit: 'v1', at: '2026-12-23T10:00:00.000Z' },
  });
  const elements = document.querySelectorAll('*').length;
  return { seen, elements, walks, boxes, styles };
};

test('one look walks the page once and measures nothing twice', async () => {
  const { seen, elements, walks, boxes, styles } = await countWork(PAGE);
  expect(seen.rows.length).toBeGreaterThan(100);
  expect(walks).toHaveBeenCalledTimes(1);
  const measured = boxes.mock.contexts;
  expect(new Set(measured).size).toBe(measured.length);
  expect(measured.length).toBeLessThan(elements);
  const styled = styles.mock.calls.map(([element]) => element);
  expect(new Set(styled).size).toBe(styled.length);
});

test('an open shadow root is one more walk, and the rest of the page is not walked again', async () => {
  document.body.innerHTML = '';
  const { walks } = await countWork('<div id=host></div><p>Total ₹49</p>');
  expect(walks).toHaveBeenCalledTimes(1);
  document.getElementById('host')?.attachShadow({ mode: 'open' }).append('Delivery');
  const { takeSnapshot } = await import('../src/index.ts');
  walks.mockClear();
  takeSnapshot({
    ...{ doc: document, seq: 0, host: 'demo', visit: 'v1', at: '2026-12-23T10:00:00.000Z' },
    attribution: { originOf: () => ({ from: 'page' }) },
  });
  expect(walks).toHaveBeenCalledTimes(2);
});
