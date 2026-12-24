// The published page with the real capture and core code. Nothing here names a finding by heart, except
// the platform fee: the practice shop always adds it at the last step.
import {
  bill,
  expect,
  openHome,
  type Page,
  PHONE,
  pull,
  pullButton,
  reachPayment,
  scrollTour,
  settle,
  shop,
  showBook,
  step,
  switches,
  test,
  tieBook,
  WIDE,
  widthOver,
} from './home.ts';

const rupees = (text: string | null) => Number((text ?? '').replace(/\D/g, ''));

/** Ends as someone who has switched every script off. Works for as many scripts as the audit names. */
const switchAllOff = async (page: Page) => {
  const all = await switches(page).all();
  expect(all.length).toBeGreaterThan(0);
  for (const toggle of all) {
    const before = rupees(await bill(page).locator('.amount').innerText());
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect.poll(async () => rupees(await bill(page).locator('.amount').innerText())).toBeLessThan(before);
  }
  await settle(page);
};

test.describe('at a desk', () => {
  test.use({ viewport: WIDE });

  test('the whole tour, from the shop to the tied book', async ({ page, sites }) => {
    await openHome(page, sites.live.url);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Shop it yourself\.\s*Watch the price\./);
    for (const name of ['Bag', 'Address', 'Payment']) {
      await shop(page).locator('#next').click();
      await expect(step(page, name)).toBeChecked();
    }
    await expect(page.locator('.slip')).toHaveCount(2);
    await expect(page.locator('.slip', { hasText: 'care-upsell.js' })).toContainText('You did not add it.');
    await expect(page.locator('.slip', { hasText: 'checkout-fees.js' })).toContainText('Platform fee');
    await settle(page);
    const paid = rupees(await page.locator('.price .amount').innerText());

    await pull(page);
    await expect(page.locator('.note')).toContainText(/was added after the product page\. \w+ scripts? did it\./);
    expect(rupees(await page.locator('.price .amount').innerText())).toBeLessThan(paid);

    await scrollTour(page, 0.95);
    await expect(page.getByRole('heading', { name: 'Take the page apart.' })).toBeInViewport();
    await expect(bill(page)).toContainText('What your customer pays');
    await switchAllOff(page);

    await showBook(page);
    await page.getByRole('radio', { name: /^Loose ends/ }).click();
    await expect(page.locator('.entry:not([data-aside])').first()).toContainText('Loose end');
    await tieBook(page);
    await expect(page.locator('.cover-words')).toContainText('explained.');
    await page.getByRole('button', { name: 'Open it again' }).click();
    await expect(page.getByRole('button', { name: 'Tie it up' })).toBeFocused();
  });

  test('shops for people who will not click, and starts over', async ({ page, sites }) => {
    await openHome(page, sites.live.url);
    await page.getByRole('button', { name: 'Shop it for me' }).click();
    await expect(pullButton(page)).toBeVisible();
    await page.getByRole('button', { name: 'Shop again' }).click();
    await expect(step(page, 'Product')).toBeChecked();
    await expect(page.locator('.slip')).toHaveCount(0);
    await expect(shop(page).getByRole('button', { name: 'Add to bag' })).toBeVisible();
  });

  test('scrolling on without shopping still ends in a finished journey, and scrolling back reassembles it', async ({
    page,
    sites,
  }) => {
    await openHome(page, sites.live.url);
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, 1900);
    await expect(page.getByRole('heading', { name: 'Take the page apart.' })).toBeInViewport();
    await expect(switches(page)).not.toHaveCount(0);
    await scrollTour(page, 0);
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
    await expect(step(page, 'Payment')).toBeChecked();
    await expect(page.locator('.apart-lede')).toHaveCSS('opacity', '0');
  });

  test('everything can be done with the keyboard', async ({ page, sites }) => {
    await openHome(page, sites.live.url);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to the page' })).toBeFocused();
    const walkTo = async (target: ReturnType<Page['locator']>) => {
      for (let presses = 0; presses < 40; presses++) {
        if (await target.evaluate((element) => element === document.activeElement)) return;
        await page.keyboard.press('Tab');
      }
      throw new Error('forty tabs did not reach it');
    };
    await walkTo(step(page, 'Product'));
    for (const name of ['Bag', 'Address', 'Payment']) {
      await page.keyboard.press('ArrowRight');
      await expect(step(page, name)).toBeFocused();
      await expect(step(page, name)).toBeChecked();
    }
    await walkTo(page.getByRole('button', { name: 'Show as a table' }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('table', { name: /price/i })).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('.facts[data-shown]')).toHaveCount(0);

    await page.keyboard.press('Shift+Tab');
    await walkTo(pullButton(page));
    await page.keyboard.press('Enter');
    await expect(page.locator('.note')).toBeVisible();

    await walkTo(switches(page).first());
    await expect(switches(page).first()).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Space');
    await expect(switches(page).first()).toHaveAttribute('aria-checked', 'false');

    await walkTo(page.getByRole('radio', { name: 'All 13' }));
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.entry[data-aside]')).not.toHaveCount(0);
    await walkTo(page.getByRole('button', { name: 'Tie it up' }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Tied.' })).toBeFocused();
  });

  test('the frayed end can be taken and pulled', async ({ page, sites }) => {
    await openHome(page, sites.live.url);
    await reachPayment(page);
    const end = await page.locator('.thread-handle').boundingBox();
    if (!end) throw new Error('the frayed end has no handle');
    const [x, y] = [end.x + end.width / 2, end.y + end.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 90, y + 6, { steps: 6 });
    await page.mouse.up();
    await expect(page.locator('.note')).toBeVisible();
  });

  test('asks no other place for anything, and puts no error in the console', async ({ page, sites }) => {
    const elsewhere: string[] = [];
    const errors: string[] = [];
    page.on('request', (request) => {
      if (!/^(data|blob):/.test(request.url()) && !request.url().startsWith(sites.live.url))
        elsewhere.push(request.url());
    });
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await openHome(page, sites.live.url);
    await reachPayment(page);
    await pull(page);
    await scrollTour(page, 0.95);
    await showBook(page);
    for (const file of ['how-it-works.html', 'privacy.html', 'sample-report.html']) {
      await page.goto(`${sites.live.url}${file}`);
      await page.waitForLoadState('load');
    }
    expect(elsewhere).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('an address that is not in the book leads home', async ({ page, sites }) => {
    const answer = await page.goto(`${sites.live.url}nothing/here`);
    expect(answer?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The thread has snapped.');
    await page.getByRole('main').getByRole('link').click();
    await expect(page).toHaveURL(sites.live.url);
  });
});

test.describe('by touch', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test('the shop, the pull, the toggles, the filters and the knot', async ({ page, sites }) => {
    await openHome(page, sites.live.url);
    await page.getByRole('button', { name: 'Shop it for me' }).tap();
    await expect(pullButton(page)).toBeInViewport({ ratio: 1 });
    await pullButton(page).tap();
    await expect(page.locator('.thread')).toHaveAttribute('data-phase', 'pulled');
    await expect(page.locator('.note')).toBeVisible();
    for (const toggle of await switches(page).all()) {
      await toggle.tap();
      await expect(toggle).toHaveAttribute('aria-checked', 'false');
    }
    await expect(bill(page)).toContainText('\u20b9');
    await page.getByRole('radio', { name: /^Straight/ }).tap();
    await expect(page.locator('.entry[data-aside]')).not.toHaveCount(0);
    await page.getByRole('button', { name: 'Tie it up' }).tap();
    await expect(page.getByRole('heading', { name: 'Tied.' })).toBeVisible();
    expect(await widthOver(page)).toBe(0);
  });

  test('a finger can take the frayed end', async ({ page, sites }) => {
    await openHome(page, sites.live.url);
    await reachPayment(page);
    const handle = page.locator('.thread-handle');
    await handle.scrollIntoViewIfNeeded();
    await settle(page);
    const end = await handle.boundingBox();
    if (!end) throw new Error('the frayed end has no handle');
    const [x, y] = [end.x + end.width / 2, end.y + end.height / 2];
    const finger = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
      finger.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await touch('touchStart', [{ x, y }]);
    for (const down of [25, 50, 80]) await touch('touchMove', [{ x, y: y + down }]);
    await touch('touchEnd', []);
    await expect(page.locator('.thread')).toHaveAttribute('data-phase', 'pulled');
  });
});

for (const [name, viewport] of [
  ['a desk', WIDE],
  ['a phone', PHONE],
] as const)
  test.describe(`without movement, on ${name}`, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } });

    test('every scene is whole as it stands, and nothing runs by itself', async ({ page, sites }) => {
      await openHome(page, sites.live.url);
      await reachPayment(page);
      await expect(page.locator('.slip').first()).toBeVisible();
      await pull(page);
      await page.locator('#apart').evaluate((apart) => apart.scrollIntoView());
      await expect(page.locator('.sheet-paper').first()).toHaveCSS('opacity', '1');
      await expect(bill(page)).toBeVisible();
      await switchAllOff(page);
      await showBook(page);
      await tieBook(page);
      const linked = await page.evaluate(
        () => document.getAnimations().filter(({ timeline }) => !(timeline instanceof DocumentTimeline)).length,
      );
      expect(linked).toBe(0);
      expect(await widthOver(page)).toBe(0);
    });
  });

for (const [name, viewport] of [
  ['a desk', WIDE],
  ['a phone', PHONE],
] as const)
  test.describe(`in a browser without scroll timelines, at ${name}`, () => {
    test.use({ viewport });

    test('the page lies apart, labelled, as a picture', async ({ page, sites }) => {
      await page.route('**/*.css', async (route) => {
        const answer = await route.fetch();
        const styles = await answer.text();
        const without = styles.replace(/@supports\s*\(animation-timeline:\s*view\(\)\)/g, '@supports (no-such: thing)');
        await route.fulfill({ response: answer, body: without });
      });
      await openHome(page, sites.live.url);
      await reachPayment(page);
      await page.locator('#apart').evaluate((apart) => apart.scrollIntoView());
      await expect(page.getByRole('heading', { name: 'Take the page apart.' })).toBeInViewport();
      await expect(page.locator('.sheet-paper').first()).toHaveCSS('opacity', '1');
      await expect(page.locator('.tour')).toHaveAttribute('data-scene', 'thread');
      await switchAllOff(page);
      await showBook(page);
      expect(await page.locator('.book-open').evaluate((open) => getComputedStyle(open).transform)).toBe('none');
      expect(await widthOver(page)).toBe(0);
    });
  });
