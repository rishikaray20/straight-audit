// The same visit with and without this package. The page writes down everything it can notice, and both
// diaries have to be the same.
import { expect, type Page, test } from '@playwright/test';
import { captureScript, LINKED_WATCH, openSideWorld, type Shop, startShop } from './shop.ts';

const BAG = `
const log = [];
window.log = log;
const say = (...words) => log.push(words.join(' '));
for (const name of ['pointerdown', 'mousedown', 'focusin', 'focusout', 'pointerup', 'mouseup', 'click', 'keydown', 'input', 'change', 'submit', 'popstate', 'DOMContentLoaded', 'load'])
  addEventListener(name, (event) => say(name, event.target.id || event.target.nodeName, event.eventPhase, event.defaultPrevented), name !== 'click');
new MutationObserver((records) => {
  for (const { type, target, addedNodes, removedNodes, attributeName } of records)
    say('changed', type, target.id || target.nodeName, addedNodes.length, removedNodes.length, attributeName);
}).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });

let extras = 0;
const paint = () => {
  total.textContent = 'Total \u20b9' + (1299 + extras);
  say('total', total.textContent);
};
const row = document.createElement('p');
row.id = 'fee';
row.append('Platform fee ', Object.assign(document.createElement('b'), { textContent: '\u20b929' }));
say('gave back', bill.insertBefore(row, total) === row, bill.append('') === undefined);
extras += 29;
bill.insertAdjacentHTML('afterbegin', '<p id=late>Item \u20b91,299</p>');
for (const wrong of [() => bill.appendChild(null), () => bill.insertBefore(row, document.head), () => bill.insertAdjacentHTML('nowhere', '')])
  try { wrong(); } catch (error) { say(error.name, error.message, error instanceof Error || error instanceof DOMException); }
say(Element.prototype.append.toString(), Element.prototype.append.length, Node.prototype.appendChild.name);
say(Object.keys(window).filter((key) => key !== 'log').length > 0, Object.keys(Element.prototype).length, Object.keys(Node.prototype).join());
let caught = '';
const frame = document.createElement('iframe');
frame.id = 'frame';
document.body.append(frame);
frame.contentDocument.body.append(document.createElement('i'));
say('frame', frame.contentDocument.body.innerHTML, frame.contentDocument.body.firstChild instanceof frame.contentWindow.HTMLElement);
gift.addEventListener('change', () => { extras += gift.checked ? 99 : -99; paint(); });
next.addEventListener('click', () => { history.pushState(null, '', '/payment'); step.innerHTML = '<h2>Payment</h2><button id=pay type=button>Pay</button>'; });
form.addEventListener('submit', (event) => { event.preventDefault(); hello.textContent = 'Hello ' + who.value; });
paint();`;

const PAGE = `<!doctype html><title>Bag</title><h1>Your bag</h1><div id=bill><p id=total>Total \u20b91,299</p></div>
<label><input type=checkbox id=gift> Gift wrap \u20b999</label>
<form id=form><label>Name <input id=who></label><button id=send>Save</button></form><p id=hello></p>
<div id=step><button id=next type=button>Continue</button></div><script src="/bag.js"></script>`;

let shop: Shop;
test.beforeAll(async () => {
  shop = await startShop({ '/cart': PAGE, '/bag.js': BAG });
});
test.afterAll(() => shop.close());

/** Goes through the page as a shopper does, and brings back all the page could see. */
const visit = async (page: Page, isDone: () => Promise<unknown>) => {
  await page.goto(`${shop.url}/cart`);
  await page.click('#gift');
  await page.click('#who');
  await page.keyboard.type('Asha');
  await page.keyboard.press('Enter');
  await page.click('#send');
  await page.click('#next');
  await page.click('#pay');
  await page.goBack();
  await isDone();
  return page.evaluate(() => ({
    log: (window as unknown as { log: string[] }).log,
    html: document.documentElement.outerHTML,
    path: location.pathname,
    total: document.getElementById('total')?.textContent,
  }));
};

test('a page that is watched sees, says and adds up exactly what it does alone', async ({ browser }) => {
  const plain = await browser.newPage();
  const alone = await visit(plain, async () => undefined);
  expect(alone.total).toBe('Total \u20b91427');
  expect(alone.log.length).toBeGreaterThan(60);

  const watched = await browser.newPage();
  await watched.addInitScript({ path: 'packages/capture/dist/page.js' });
  await watched.addInitScript(() => {
    const reports: unknown[] = [];
    Object.defineProperty(window, 'reports', { value: reports, enumerable: false });
    straightAudit.watch({ host: 'runner', visit: 'v1', seq: 0, report: (one) => reports.push(one) });
  });
  const reportCount = () => watched.evaluate(() => (window as unknown as { reports: unknown[] }).reports.length);
  const seen = await visit(watched, () => expect.poll(reportCount).toBeGreaterThan(3));
  expect(seen).toEqual(alone);

  const linked = await browser.newPage();
  const side = await openSideWorld(linked, `${captureScript()}\n${LINKED_WATCH}`);
  const seenBeside = await visit(linked, () =>
    expect.poll(() => side.evaluate<number>('reports.length')).toBeGreaterThan(3),
  );
  expect(seenBeside).toEqual(alone);
  // The page cannot reach what watches it from another world.
  expect(await linked.evaluate(() => typeof (globalThis as { straightAudit?: unknown }).straightAudit)).toBe(
    'undefined',
  );

  const actions = await side.evaluate<string[]>(
    `reports.flatMap(({ actions }) => actions.map(({ did, target }) => did + ' ' + target.css))`,
  );
  expect(actions).toEqual(
    expect.arrayContaining(['navigate ', 'choose #gift', 'type #who', 'click #send', 'click #next']),
  );
});
