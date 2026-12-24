// What only a real window can show: the pixels under the words.
import { expect, test } from '@playwright/test';
import { buildViews, type Opened, openViews } from '../test/layout/open.ts';

const LEAST_CONTRAST = 4.5;
const LAPTOP = { width: 1366, height: 768 };
const PHONE = { width: 360, height: 780 };
/** Hides every letter and leaves what is under it. */
const NO_LETTERS =
  '*, *::before, *::after { color: transparent !important; caret-color: transparent !important } svg text { fill: transparent !important }';

const weakestIn = async ({ page }: Opened, name: string) => {
  await page.evaluate((view) => harness.draw(view), name);
  // The whole page at once, so that everything on it is in the picture.
  const height = await page.evaluate(() => {
    for (const details of document.querySelectorAll('details')) details.open = true;
    return document.documentElement.scrollHeight;
  });
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height });
  const letters = await page.evaluate(() => harness.readLetters());
  const hidden = await page.addStyleTag({ content: NO_LETTERS });
  const picture = (await page.screenshot({ scale: 'css' })).toString('base64');
  await hidden.evaluate((element) => element.parentNode?.removeChild(element));
  const measured = await page.evaluate(([png, all]) => harness.measureContrast(png, all), [picture, letters] as const);
  return { read: letters.length, weakest: measured[0] };
};

/** The side panel is never as wide as a laptop, and its cloth is the same at every width. */
const GROUPS = [
  { name: 'the report on a laptop', size: LAPTOP, views: ['report-rich', 'report-empty', 'report-edited'] },
  { name: 'the report on a phone', size: PHONE, views: ['report-rich', 'report-compared'] },
  { name: 'the library on a laptop', size: LAPTOP, views: ['library-books', 'library-empty'] },
  { name: 'the library on a phone', size: PHONE, views: ['library-asking', 'library-empty'] },
  {
    name: 'the panel with nothing recorded',
    size: PHONE,
    views: ['first', 'ask', 'frame', 'toolbar', 'short', 'full', 'unsupported', 'error'].map((at) => `panel-${at}`),
  },
  {
    name: 'the panel with a thread',
    size: PHONE,
    views: ['recording', 'recording-one', 'recording-none', 'stop', 'finishing', 'finished', 'nothing'].map(
      (at) => `panel-${at}`,
    ),
  },
];

let opened: Opened;
test.beforeAll(async ({ browser }) => {
  opened = await openViews(browser, await buildViews());
});
test.afterAll(() => opened.page.context().close());

for (const { name, size, views } of GROUPS) {
  test(`words in ${name} stand out from the worst pixel under them`, async () => {
    const lowest: Record<string, number> = {};
    for (const view of views) {
      await opened.page.setViewportSize(size);
      const { read, weakest } = await weakestIn(opened, view);
      expect(read, view).toBeGreaterThan(0);
      lowest[`${view}: ${weakest?.text}`] = Number((weakest?.contrast ?? 0).toFixed(2));
    }
    test.info().annotations.push({ type: 'lowest contrast', description: JSON.stringify(lowest) });
    expect(Object.entries(lowest).filter(([, contrast]) => contrast < LEAST_CONTRAST)).toEqual([]);
    expect(opened.errors).toEqual([]);
  });
}
