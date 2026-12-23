// Types a made-up person into every field of a checkout that repeats all of it, and then looks for them in
// everything this package gives out: observations, actions and painted pictures.

import { expect, type Page, test, type Worker } from '@playwright/test';
import type { Observation, ShopperAction } from '@straight-audit/core';
import { observation } from '@straight-audit/core';
import { createWorker, type Worker as Reader } from 'tesseract.js';
import { captureScript, type Shop, startShop } from './shop.ts';

const PERSON = {
  name: 'Meenakshi Raghunathan',
  phone: '9876501234',
  email: 'meenakshi.r@example.com',
  address: '42 Lotus Lane, Indiranagar',
  pincode: '560038',
  otp: '583920',
  card: '4111 1111 1111 7788',
  expiry: '11/29',
  cvv: '739',
  upi: 'meenakshi@okbank',
} as const;

/** Any of these in what was given out would tell who the shopper is. */
const TELLS = /meenakshi|raghunathan|98765|01234|lotus|indiranagar|560038|583920|4111|7788|11 ?\/ ?29|\b739\b|okbank/i;

const FIELD = (id: string, label: string, more = '') =>
  `<p><label>${label} <input id=${id} name=${id} ${more}></label></p>`;
const HEAD = `<!doctype html><meta charset="utf-8"><style>
  body { font: 20px/1.6 sans-serif; margin: 24px; color: #111; background: #fff }
  input, button { font: inherit } #tag::after { content: attr(data-for) } svg text { font: 20px sans-serif }
</style>`;
const BILL = '<div id=bill><p>Item total \u20b91,299</p><p>Delivery \u20b949</p><p>Total \u20b91,348</p></div>';

/** The page repeats each field while it is being filled in, in the ways shops do. */
const ADDRESS = `${HEAD}<title>Address</title><h1>Delivery address</h1><form onsubmit="return false">
${FIELD('name', 'Full name')}${FIELD('phone', 'Mobile number', 'type=tel')}${FIELD('email', 'Email', 'type=email')}
${FIELD('address', 'Address')}${FIELD('pincode', 'PIN code')}<button id=save>Continue</button></form>
<p id=hello></p><p id=tag></p><p id=dashed></p><svg id=drawn width=700 height=34></svg>${BILL}
<script>
const show = () => {
  const value = (id) => document.getElementById(id).value;
  const first = value('name').split(' ')[0];
  hello.innerHTML = 'Hi <b></b>, we deliver to <i></i> ' + value('pincode');
  hello.children[0].textContent = value('name').toUpperCase();
  hello.children[1].textContent = value('address');
  tag.dataset.for = 'Gift tag: ' + first;
  dashed.textContent = 'We call +91 ' + value('phone').replace(/^(.{5})/, '$1-') + ' or write to ' + value('email');
  drawn.innerHTML = '<text y=24></text>';
  drawn.firstChild.textContent = 'Parcel for ' + value('name');
  document.title = 'Address of ' + first;
};
addEventListener('input', show);
save.addEventListener('click', () => { location.href = '/otp?phone=' + document.getElementById('phone').value; });
</script>`;

const OTP = `${HEAD}<title>Code</title><h1>Enter the 6 digit code</h1><p>Sent to +91 98765 01234</p>
<div id=boxes>${'<input maxlength=1 size=1>'.repeat(6)}</div><p id=echo></p><button id=verify>Verify</button>${BILL}
<script>
const all = [...document.querySelectorAll('#boxes input')];
boxes.addEventListener('input', (event) => {
  const next = all[all.indexOf(event.target) + 1];
  if (next) next.focus();
  else { echo.textContent = 'You entered ' + all.map((box) => box.value).join(' '); boxes.remove(); }
});
verify.addEventListener('click', () => { location.href = '/payment'; });
</script>`;

const PAYMENT = `${HEAD}<title>Payment</title><h1>Payment</h1>
<div><h3>Deliver to</h3><p>Meenakshi Raghunathan</p><p>42 Lotus Lane, Indiranagar 560038</p><button>Change</button></div>
<form onsubmit="return false">${FIELD('card', 'Card number')}${FIELD('expiry', 'Expiry')}${FIELD('cvv', 'CVV', 'type=password')}${FIELD('upi', 'UPI ID')}</form>
<p id=face></p><p id=short></p><button id=pay>Pay \u20b91,348</button>${BILL}
<script>
addEventListener('input', () => {
  const digits = card.value.replaceAll(' ', '');
  face.textContent = card.value + ' valid till ' + expiry.value + ' ' + upi.value;
  short.textContent = 'Card ending ' + digits.slice(-4) + ', **** **** **** ' + digits.slice(-4);
});
</script>`;

const AT = '2026-12-23T10:00:00.000Z';
let shop: Shop;
let reader: Reader;

test.beforeAll(async () => {
  shop = await startShop({
    '/address': ADDRESS,
    '/otp': OTP,
    '/payment': PAYMENT,
    '/blank': HEAD,
    '/painter.js': captureScript(),
  });
  // The words are read by a program that knows nothing of this package. Its data is already on this machine.
  reader = await createWorker('eng', 1, {
    langPath: 'node_modules/@tesseract.js-data/eng/4.0.0',
    cacheMethod: 'none',
  });
});
test.afterAll(async () => {
  await reader.terminate();
  await shop.close();
});
test.use({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });

/** Everything given out during the visit, in the order it came. */
interface Given {
  readonly observations: Observation[];
  readonly actions: ShopperAction[];
}

const follow = async (page: Page, given: Given): Promise<void> => {
  await page.evaluate(
    ([seq, at]) => {
      const tell = globalThis as unknown as Record<'onReport' | 'onDone', (text: string) => void>;
      straightAudit.watch({
        ...{ host: 'runner', visit: 'v1', seq, now: () => at },
        report: (one) => tell.onReport(JSON.stringify(one)),
        onAction: (action) => tell.onDone(JSON.stringify(action)),
      });
    },
    [given.observations.length, AT] as const,
  );
};

/** The background of the extension is a service worker, so the pictures are painted in one. */
const openPainter = async (page: Page): Promise<Worker> => {
  await page.goto(`${shop.url}/blank`);
  const arrived = page.context().waitForEvent('serviceworker');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/painter.js');
    await navigator.serviceWorker.ready;
  });
  return arrived;
};

interface Picture {
  readonly before: Buffer;
  readonly after: Buffer;
  readonly areas: { x: number; y: number; w: number; h: number }[];
  /** How far any pixel inside the areas is from the flat colour, on a scale of 255. */
  readonly spread: number;
}

const takePicture = async (page: Page, painter: Worker, desk: Page): Promise<Picture> => {
  const areas = await page.evaluate(() => straightAudit.privateAreas());
  const before = await page.screenshot();
  const painted = await painter.evaluate(
    async ([png, rects]) => {
      const { capture } = globalThis as unknown as { capture: typeof import('../src/index.ts') };
      const bytes = Uint8Array.from(atob(png), (character) => character.charCodeAt(0));
      return capture.paintOut(new Blob([bytes], { type: 'image/png' }), rects, 2);
    },
    [before.toString('base64'), areas] as const,
  );
  expect(painted).toMatchObject({ w: 1800, h: 1800 });
  const { png, spread } = await desk.evaluate(
    async ([webp, rects]) => {
      const bytes = Uint8Array.from(atob(webp), (character) => character.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }));
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width: bitmap.width, height: bitmap.height });
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      context.drawImage(bitmap, 0, 0);
      const cover = [0x6b, 0x72, 0x80, 0xff];
      let spread = 0;
      for (const { x, y, w, h } of rects) {
        // The outermost pixels are blended with their neighbours by the picture format.
        const { data } = context.getImageData(x * 2 + 4, y * 2 + 4, Math.max(1, w * 2 - 8), Math.max(1, h * 2 - 8));
        data.forEach((value, at) => {
          spread = Math.max(spread, Math.abs(value - (cover[at % 4] ?? 0)));
        });
      }
      return { png: canvas.toDataURL('image/png').split(',')[1] ?? '', spread };
    },
    [painted.webp, areas] as const,
  );
  return { before, after: Buffer.from(png, 'base64'), areas, spread };
};

const wordsIn = async (picture: Buffer): Promise<string> => (await reader.recognize(picture)).data.text;

test('a person typed into every field is in no observation, no action and no picture', async ({ context }) => {
  test.setTimeout(100_000);
  const given: Given = { observations: [], actions: [] };
  const desk = await context.newPage();
  const painter = await openPainter(desk);
  const page = await context.newPage();
  await page.addInitScript({ path: 'packages/capture/dist/page.js' });
  await page.exposeFunction('onReport', (text: string) => given.observations.push(observation.parse(JSON.parse(text))));
  await page.exposeFunction('onDone', (text: string) => given.actions.push(JSON.parse(text)));
  const pictures: Picture[] = [];
  const type = async (id: keyof typeof PERSON) => {
    await page.click(`#${id}`);
    await page.keyboard.type(PERSON[id]);
  };
  const settled = (count: number) => expect.poll(() => given.observations.length).toBeGreaterThanOrEqual(count);

  await page.goto(`${shop.url}/address`);
  await follow(page, given);
  await settled(1);
  for (const id of ['name', 'phone', 'email', 'address', 'pincode'] as const) await type(id);
  await expect(page.locator('#hello')).toContainText('MEENAKSHI RAGHUNATHAN');
  pictures.push(await takePicture(page, painter, desk));
  await page.click('#save');

  await page.waitForURL('**/otp?**');
  const beforeCode = given.observations.length;
  await follow(page, given);
  await settled(beforeCode + 1);
  await page.click('#boxes input');
  await page.keyboard.type(PERSON.otp);
  await expect(page.locator('#echo')).toHaveText('You entered 5 8 3 9 2 0');
  pictures.push(await takePicture(page, painter, desk));
  await page.click('#verify');

  await page.waitForURL('**/payment');
  const beforeCard = given.observations.length;
  await follow(page, given);
  await settled(beforeCard + 1);
  for (const id of ['card', 'expiry', 'cvv', 'upi'] as const) await type(id);
  await page.click('h1');
  await expect(page.locator('#short')).toContainText('7788');
  pictures.push(await takePicture(page, painter, desk));

  // The visit was really recorded, and what the evidence needs is still there.
  expect(given.observations.length).toBeGreaterThanOrEqual(4);
  const stored = JSON.stringify(given);
  expect(stored).toContain('134800');
  expect(new Set(given.actions.map(({ did }) => did))).toEqual(new Set(['navigate', 'type', 'click']));
  expect(new Set(given.observations.map(({ stage }) => stage))).toEqual(new Set(['address', 'otp', 'payment']));
  expect(stored.replace(/"at":"[^"]*"/g, '')).not.toMatch(TELLS);
  // Also without the marks a page may put between the parts of a value.
  expect(stored.replace(/[^\p{L}\p{N}]/gu, '')).not.toMatch(/meenakshi|9876501234|583920|41111111|560038|lotuslane/i);

  console.log('largest distance from the flat colour:', pictures.map(({ spread }) => spread).join(', '));
  for (const { before, after, areas, spread } of pictures) {
    expect(areas.length).toBeGreaterThan(1);
    // Ink on this page is 200 away from the paper. The picture format itself moves a flat colour a little.
    expect(spread).toBeLessThan(24);
    const [plain, covered] = [await wordsIn(before), await wordsIn(after)];
    // The reader does see the person in the picture as it was, so not finding them afterwards means something.
    expect(plain).toMatch(TELLS);
    expect(covered).not.toMatch(TELLS);
    expect(covered).toMatch(/Total/);
    expect(covered).toMatch(/1,348/);
  }
});
