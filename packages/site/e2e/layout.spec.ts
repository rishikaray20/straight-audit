// Where things are, for journeys with one, two, three and five scripts. The journeys are made up. The
// page that draws them is the published one.
import {
  expect,
  openHome,
  type Page,
  PHONE,
  pull,
  reachPayment,
  SMALL_PHONE,
  scrollTour,
  showBook,
  showLastOfApart,
  showPinnedApart,
  test,
  tieBook,
  WIDE,
  widthOver,
} from './home.ts';

const SCRIPTS = [1, 2, 3, 5];
/** What must never lie over each other, whichever way the scenes follow one another. */
const SCENES_IN_FLOW = '#shop, .lede h1, .steps, .thread-slip, .apart-lede h2, .labels, .bill, .page h2';

/** Boxes of everything that matches, in window pixels, without what cannot be seen. */
const boxes = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((elements) =>
    elements
      .filter((element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((element) => {
        const { left, top, right, bottom } = element.getBoundingClientRect();
        return { left, top, right, bottom, name: (element.textContent ?? '').trim().slice(0, 40) || element.className };
      }),
  );
type Placed = Awaited<ReturnType<typeof boxes>>[number];

const overlaps = (one: Placed, other: Placed) =>
  Math.min(one.right, other.right) - Math.max(one.left, other.left) > 1 &&
  Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 1;

/** Names of the pairs that cover each other. */
const collisions = (placed: readonly Placed[]) =>
  placed.flatMap((one, index) =>
    placed
      .slice(index + 1)
      .filter((other) => overlaps(one, other))
      .map((other) => `${one.name} / ${other.name}`),
  );

/** Amounts and words that do not fit in their own box, or leave the window sideways. */
const clipped = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((elements) =>
    elements
      .filter((element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .filter((element) => {
        const { left, right } = element.getBoundingClientRect();
        const spills = element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).display !== 'inline';
        return spills || left < -0.5 || right > innerWidth + 0.5;
      })
      .map((element) => element.textContent),
  );

/** Rows and script names on the lifted sheets that something else is lying over, or that are out of sight. */
const coveredOnSheets = (page: Page) =>
  page.evaluate(() => {
    // The policy of the page refuses a style element, and lets a sheet made by a program through.
    const reach = new CSSStyleSheet();
    // Only what is painted counts. The boxes the sheets hang in are as large as the whole page.
    reach.replaceSync(`
      .world :is(.kapas, .sheet-paper), .world :is(.kapas, .sheet-paper) * { pointer-events: auto !important }
      .cords, .labels, .apart-lede { visibility: hidden !important }`);
    document.adoptedStyleSheets.push(reach);
    const covered = [...document.querySelectorAll('.sheet')].flatMap((sheet) =>
      [...sheet.querySelectorAll('.sheet-row b, .sheet-paper > *, .kapas-row:not([data-lifted]) dd')]
        .filter((element) => {
          const { left, top, width, height } = element.getBoundingClientRect();
          const above = document.elementFromPoint(left + width / 2, top + height / 2);
          return above?.closest('.sheet') !== sheet;
        })
        .map((element) => element.textContent),
    );
    document.adoptedStyleSheets.pop();
    return covered;
  });

for (const scripts of SCRIPTS) {
  test.describe(`${scripts} ${scripts === 1 ? 'script' : 'scripts'}`, () => {
    test.describe('at 1366 by 768', () => {
      test.use({ viewport: WIDE });

      test('the shop, the thread, every slip and the action are in view together', async ({ page, sites }) => {
        await openHome(page, `${sites.scenes.url}?scripts=${scripts}`);
        await reachPayment(page);
        await expect(page.locator('.slip')).toHaveCount(scripts);
        const parts = '.lede h1, #shop, .steps, .thread-slip, .price .amount, .go button, .help';
        const placed = await boxes(page, parts);
        for (const { name, left, top, right, bottom } of placed) {
          expect(left, name).toBeGreaterThanOrEqual(0);
          expect(top, name).toBeGreaterThanOrEqual(0);
          expect(right, name).toBeLessThanOrEqual(WIDE.width);
          expect(bottom, name).toBeLessThanOrEqual(WIDE.height);
        }
        expect(placed).toHaveLength(6 + scripts);
        expect(collisions(placed)).toEqual([]);
        expect(await clipped(page, '.amount, .slip p, .thread-name')).toEqual([]);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        expect(await widthOver(page)).toBe(0);

        await pull(page);
        expect(collisions(await boxes(page, '.lede h1, #shop, .steps, .price .amount, .note, .help'))).toEqual([]);
      });

      test('apart, no layer covers the heading, a label or a row', async ({ page, sites }) => {
        await openHome(page, `${sites.scenes.url}?scripts=${scripts}`);
        await reachPayment(page);
        await scrollTour(page, 0.95);
        await expect(page.locator('.label')).toHaveCount(scripts + 1);
        const words = await boxes(page, '.apart-lede h2, .apart-lede p, .label, .bill');
        const sheets = await boxes(page, '.world .kapas-row b, .world .kapas-row dd, .sheet-paper');
        expect(collisions(words)).toEqual([]);
        for (const word of words)
          expect(
            sheets.filter((sheet) => overlaps(word, sheet)),
            word.name,
          ).toEqual([]);
        for (const { name, bottom, right } of words) {
          expect(bottom, name).toBeLessThanOrEqual(WIDE.height);
          expect(right, name).toBeLessThanOrEqual(WIDE.width);
        }
        expect(await coveredOnSheets(page)).toEqual([]);
        expect(await clipped(page, '.label-amount, .label p, .bill .amount')).toEqual([]);
        expect(await widthOver(page)).toBe(0);
      });
    });

    for (const viewport of [PHONE, SMALL_PHONE])
      test.describe(`at ${viewport.width} wide`, () => {
        test.use({ viewport, hasTouch: true, isMobile: true });

        test('nothing overlaps, spills or scrolls sideways', async ({ page, sites }) => {
          await openHome(page, `${sites.scenes.url}?scripts=${scripts}`);
          expect(await clipped(page, 'header *, .lede *, .steps *, .strip *')).toEqual([]);
          await reachPayment(page);
          await expect(page.locator('.slip')).toHaveCount(scripts);
          expect(collisions(await boxes(page, '.thread-slip, .thread-stop > .thread-name, .help, #shop'))).toEqual([]);
          expect(collisions(await boxes(page, '.strip .price, .strip button'))).toEqual([]);
          expect(await clipped(page, '.amount, .slip p, .thread-name, .strip *')).toEqual([]);

          await showPinnedApart(page);
          expect(await coveredOnSheets(page)).toEqual([]);
          await showLastOfApart(page);
          expect(collisions(await boxes(page, '.apart-lede, .label, .bill, .sheet-paper'))).toEqual(
            collisions(await boxes(page, '.sheet-paper')),
          );
          expect(await clipped(page, '.label-amount, .label p, .bill .amount')).toEqual([]);

          await showBook(page);
          expect(collisions(await boxes(page, '.entry, .page h2, .page-foot'))).toEqual([]);
          await tieBook(page);
          expect(await clipped(page, '.cover-words *, .tied-next *')).toEqual([]);
          expect(await widthOver(page)).toBe(0);
        });
      });
  });
}

test.describe('without a pinned stage', () => {
  test.use({ viewport: WIDE, contextOptions: { reducedMotion: 'reduce' } });

  test('the scenes follow one another instead of sharing one place', async ({ page, sites }) => {
    await openHome(page, `${sites.scenes.url}?scripts=5`);
    await reachPayment(page);
    expect(collisions(await boxes(page, SCENES_IN_FLOW))).toEqual([]);
    await showLastOfApart(page);
    expect(collisions(await boxes(page, SCENES_IN_FLOW))).toEqual([]);
    expect(await coveredOnSheets(page)).toEqual([]);
  });
});

test.describe('other windows', () => {
  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1100, height: 700 },
    { width: 820, height: 1180 },
    { width: 1366, height: 620 },
  ])
    test(`${viewport.width} by ${viewport.height} keeps everything apart`, async ({ page, sites }) => {
      await page.setViewportSize(viewport);
      await openHome(page, `${sites.scenes.url}?scripts=3`);
      await reachPayment(page);
      expect(collisions(await boxes(page, '.lede h1, #shop, .steps, .thread-slip, .price .amount, .help'))).toEqual([]);
      expect(await clipped(page, '.amount, .slip p')).toEqual([]);
      await showLastOfApart(page);
      expect(collisions(await boxes(page, SCENES_IN_FLOW))).toEqual([]);
      const words = await boxes(page, '.apart-lede h2, .apart-lede p, .label, .bill');
      expect(collisions(words)).toEqual([]);
      expect(await coveredOnSheets(page)).toEqual([]);
      expect(await widthOver(page)).toBe(0);
    });

  for (const viewport of [WIDE, PHONE, SMALL_PHONE])
    for (const file of ['how-it-works.html', 'privacy.html', 'sample-report.html', '404.html'])
      test(`${file} at ${viewport.width} wide does not scroll sideways or spill`, async ({ page, sites }) => {
        await page.setViewportSize(viewport);
        await page.goto(`${sites.live.url}${file}`);
        expect(await widthOver(page)).toBe(0);
        expect(await clipped(page, 'h1, h2, p, li, dt, dd, header a')).toEqual([]);
      });
});
