// What a visitor does on the first page, in the words of a visitor, and how to know it has finished
// moving. Every wait is for something that can be seen.
import { fileURLToPath } from 'node:url';
import { test as base, expect, type Page } from '@playwright/test';
import { type Site, serveSite } from '../scripts/serve.ts';

export const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
export const SCENES = fileURLToPath(new URL('../scenes/dist/', import.meta.url));

export const WIDE = { width: 1366, height: 768 };
export const PHONE = { width: 390, height: 844 };
export const SMALL_PHONE = { width: 360, height: 740 };

interface Sites {
  /** The site as it is published, with the real capture and core code. */
  readonly live: Site;
  /** The same page with made-up journeys of one to five scripts. */
  readonly scenes: Site;
}

export const test = base.extend<object, { sites: Sites }>({
  sites: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the names out of this pattern.
    async ({}, use) => {
      const [live, scenes] = await Promise.all([serveSite(DIST), serveSite(SCENES)]);
      await use({ live, scenes });
      await Promise.all([live.close(), scenes.close()]);
    },
    { scope: 'worker' },
  ],
});
export { expect, type Page };

/** Resolves when nothing has moved for ten frames and no timed animation is running. */
export const settle = (page: Page) =>
  page.evaluate(async () => {
    const moving = '.thread-slip, .thread-handle, .thread-price, .glide-marker, .cover, .book-open, .sheet-in, .note';
    const look = () =>
      [...document.querySelectorAll(moving)]
        .map((element) => {
          const { x, y, width } = element.getBoundingClientRect();
          return [x, y, width].map((value) => Math.round(value * 2)).join();
        })
        .join(' ');
    const isTimed = (animation: Animation) =>
      animation.timeline instanceof DocumentTimeline && animation.playState === 'running';
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    let [before, still] = [look(), 0];
    for (let frame = 0; frame < 900 && still < 10; frame++) {
      await nextFrame();
      const now = look();
      still = now === before && !document.getAnimations().some(isTimed) ? still + 1 : 0;
      before = now;
    }
    if (still < 10) throw new Error('the page is still moving after 900 frames');
  });

export const shop = (page: Page) => page.frameLocator('#shop');
export const step = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
export const pullButton = (page: Page) => page.getByRole('button', { name: 'Pull it straight' });
export const switches = (page: Page) => page.getByRole('switch');
export const bill = (page: Page) => page.locator('.bill');

export const openHome = async (page: Page, address: string) => {
  await page.goto(address);
  await expect(shop(page).getByRole('button', { name: 'Add to bag' })).toBeVisible();
  await expect(page.locator('.price .amount')).toBeVisible();
};

/** Straight to the last step, where the price can be pulled. */
export const reachPayment = async (page: Page) => {
  await step(page, 'Payment').click();
  await expect(pullButton(page)).toBeVisible();
  await settle(page);
};

export const pull = async (page: Page) => {
  await pullButton(page).click();
  await expect(page.locator('.note')).toBeVisible();
  await settle(page);
};

/** Moves to a share of the tour, the way a scroll wheel would leave it. */
export const scrollTour = async (page: Page, share: number) => {
  await page.evaluate((wanted) => {
    const tour = document.querySelector('#tour');
    if (!tour) throw new Error('there is no tour');
    const { top, height } = tour.getBoundingClientRect();
    window.scrollTo({ top: scrollY + top + (height - innerHeight) * wanted, behavior: 'instant' });
  }, share);
  await settle(page);
};

/** Narrow windows: the scene is pinned and its sheets have stopped, with some of the scroll still to go. */
export const showPinnedApart = async (page: Page) => {
  await page.locator('#apart').evaluate((apart) => {
    const { top, height } = apart.getBoundingClientRect();
    window.scrollTo({ top: scrollY + top + (height - innerHeight) * 0.65, behavior: 'instant' });
  });
  await settle(page);
};

/** The finished picture of the page apart, wherever it takes a scroll to get there. */
export const showLastOfApart = async (page: Page) => {
  await page.locator('#tour').evaluate((tour) => tour.scrollIntoView({ block: 'end', behavior: 'instant' }));
  await settle(page);
};

export const showBook = async (page: Page) => {
  await page.locator('#book').evaluate((book) => book.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await expect(page.locator('.entry')).toHaveCount(13);
  await settle(page);
};

export const tieBook = async (page: Page) => {
  await page.getByRole('button', { name: 'Tie it up' }).click();
  await expect(page.getByRole('heading', { name: 'Tied.' })).toBeVisible();
  await settle(page);
};

export const widthOver = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
