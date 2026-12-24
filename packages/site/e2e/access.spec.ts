// WCAG 2.2 AA in every state, with axe for the rules it can check and a measurement for the one it
// cannot: words on woven cloth, read against the worst pixel that lies under them.
import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  openHome,
  type Page,
  PHONE,
  pull,
  reachPayment,
  settle,
  showBook,
  showLastOfApart,
  switches,
  test,
  tieBook,
  WIDE,
} from './home.ts';
import { faintWords, smallWords } from './reading.ts';

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

const check = async (page: Page, state: string) => {
  await settle(page);
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
  const told = violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`);
  expect.soft(told, `axe, ${state}`).toEqual([]);
  expect.soft(await faintWords(page), `contrast, ${state}`).toEqual([]);
  expect.soft(await smallWords(page), `size, ${state}`).toEqual([]);
};

const checkEveryState = (scripts: number) => {
  // Several states a test, each looked at by axe and photographed twice.
  test.slow();

  test('the first scene', async ({ page, sites }) => {
    await openHome(page, `${sites.scenes.url}?scripts=${scripts}`);
    await check(page, 'first look');
    await reachPayment(page);
    await check(page, 'ready to pull');
    await page.getByRole('button', { name: 'Show as a table' }).click();
    await check(page, 'table');
    await page.getByRole('button', { name: 'Show the thread' }).click();
    await pull(page);
    await check(page, 'pulled');
  });

  test('the page that comes apart', async ({ page, sites }) => {
    await openHome(page, `${sites.scenes.url}?scripts=${scripts}`);
    await reachPayment(page);
    await showLastOfApart(page);
    await check(page, 'apart');
    await switches(page).first().click();
    await check(page, 'one script off');
  });

  test('the book', async ({ page, sites }) => {
    await openHome(page, `${sites.scenes.url}?scripts=${scripts}`);
    await reachPayment(page);
    await showBook(page);
    await check(page, 'ledger page');
    await page.getByRole('radio', { name: /^Loose ends/ }).click();
    await check(page, 'loose ends only');
    await tieBook(page);
    await check(page, 'tied');
  });

  test('the rest of the page', async ({ page, sites }) => {
    await openHome(page, sites.live.url);
    await page.locator('.rest').evaluate((rest) => rest.scrollIntoView({ behavior: 'instant' }));
    await check(page, 'after the book');
    await page.locator('footer').evaluate((foot) => foot.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await check(page, 'foot');
  });
};

test.describe('every state can be read and used at a desk', () => {
  test.use({ viewport: WIDE });
  checkEveryState(5);
});

test.describe('every state can be read and used on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });
  checkEveryState(3);

  test('everything that can be pressed is at least 24 pixels each way', async ({ page, sites }) => {
    await openHome(page, sites.live.url);
    await reachPayment(page);
    const small = await page.locator('button, main a, header a, footer a, [role="switch"]').evaluateAll((elements) =>
      elements
        .filter((element) => element.checkVisibility() && !element.closest('p, li'))
        .filter((element) => element instanceof HTMLElement && Math.min(element.offsetWidth, element.offsetHeight) < 24)
        .map((element) => element.textContent),
    );
    expect(small).toEqual([]);
  });
});

test.describe('the pages that are only words', () => {
  for (const viewport of [WIDE, PHONE])
    for (const file of ['how-it-works.html', 'privacy.html', 'sample-report.html', '404.html'])
      test(`${file} at ${viewport.width} wide`, async ({ page, sites }) => {
        await page.setViewportSize(viewport);
        await page.goto(`${sites.live.url}${file}`);
        await check(page, file);
      });
});

for (const viewport of [WIDE, PHONE])
  test(`nothing shifts while the first page loads, at ${viewport.width} wide`, async ({ page, sites }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      const shifts: number[] = [];
      Object.assign(globalThis, { shifts });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) shifts.push((entry as unknown as { value: number }).value);
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await openHome(page, sites.live.url);
    await settle(page);
    const total = await page.evaluate(() =>
      (globalThis as unknown as { shifts: number[] }).shifts.reduce((sum, value) => sum + value, 0),
    );
    expect(total).toBeLessThan(0.005);
  });
