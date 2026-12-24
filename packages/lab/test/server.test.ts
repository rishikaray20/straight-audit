import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type Lab, startLab } from '../src/index.ts';
import { pathOf } from '../src/paths.ts';
import { shopOf } from '../src/registry.ts';
import type { Place } from '../src/shop.ts';
import { NOON } from './scenes.ts';

let lab: Lab;
let now = NOON;
beforeAll(async () => {
  lab = await startLab(0, { now: () => now });
});
afterAll(() => lab.close());

const keyOf = (id: string) => `/${shopOf(id).key}`;
const pathTo = (id: string, place: Place) => pathOf(shopOf(id), { place, index: 0 });
const read = async (path: string, headers: Record<string, string> = {}) =>
  (await fetch(lab.url + path, { headers })).text();

/** A visitor with a cookie, as a browser would keep it. */
const visitor = async (shop: string, site = lab.url) => {
  const hello = await fetch(`${site}${shop}/product`);
  const cookie = hello.headers.get('set-cookie')?.split(';')[0] ?? '';
  const post = (path: string, fields: Record<string, string> | string) =>
    fetch(`${site}${shop}/${path}`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields).toString(),
      redirect: 'manual',
    });
  const get = async (path: string, extra: Record<string, string> = {}) =>
    (await fetch(`${site}${shop}/${path}`, { headers: { cookie, ...extra } })).text();
  return { post, get, cookie };
};

describe('the shop at the plain address', () => {
  test('serves the shop and says so when a page is not part of it', async () => {
    const [front, product, missing] = await Promise.all(['', '/product', '/nothing'].map((path) => read(path)));
    expect(product).toContain('Block print kurta');
    expect(front).toBe(product);
    expect(missing).toBe('Not in this shop.');
    expect((await fetch(`${lab.url}/nothing`)).status).toBe(404);
    expect((await fetch(`${lab.url}/assets/nothing.js`)).status).toBe(404);
  });
  test('sends its scripts and styles as what they are', async () => {
    const types = await Promise.all(
      ['shop.css', 'theme.js', 'checkout-fees.js'].map(async (file) =>
        (await fetch(`${lab.url}/assets/${file}`)).headers.get('content-type'),
      ),
    );
    expect(types).toEqual(['text/css', 'text/javascript', 'text/javascript'].map((type) => `${type}; charset=utf-8`));
  });
});

describe('one visitor', () => {
  const shop = keyOf('basket-sneaking/planted/cover-already-ticked');

  test('gets what was picked, and another visitor does not', async () => {
    const [asha, ravi] = [await visitor(shop), await visitor(shop)];
    const added = await asha.post('product', { colour: 'Rust', size: 'XL', quantity: '2' });
    expect(added.status).toBe(303);
    const path = added.headers.get('location') ?? '';
    expect(await asha.get(path)).toContain('Rust, XL');
    expect(await asha.get(path)).toContain('2,598');
    expect(await ravi.get(path)).toContain('Indigo, S');
  });
  test('cannot ask for what the shop does not have', async () => {
    const { post, get } = await visitor(shop);
    const added = await post('product', { colour: '<b>red</b>', size: 'huge', quantity: '-4' });
    const bag = await get(added.headers.get('location') ?? '');
    expect(bag).toContain('Indigo, S');
    expect(bag).toContain('Quantity: 1');
  });
  test('has an address written back as text, never as markup', async () => {
    const { post, get } = await visitor('');
    await post('address', {
      name: '<img src=x>',
      address: '12 Lake Road',
      city: 'Jaipur',
      state: '',
      pincode: '302001',
    });
    const payment = await get('payment');
    expect(payment).toContain('Deliver to: &lt;img src=x&gt;, 12 Lake Road, Jaipur, 302001');
    expect(payment).not.toContain('<img');
  });
  test('sees the bill follow a box that is unticked', async () => {
    const { post, get } = await visitor(shop);
    const bag = (await post('product', {})).headers.get('location') ?? '';
    expect(await get(bag)).toContain('Parcel cover');
    const bill = await (await post(`${bag}?bill=1`, {})).text();
    expect(bill).not.toContain('Parcel cover');
    expect(bill).not.toContain('<html');
    const next = (await post(bag, { cover: 'on' })).headers.get('location') ?? '';
    expect(await get(next)).toContain('Parcel cover');
  });
  test('pays for cash on delivery only after choosing it', async () => {
    const id = 'drip-pricing/honest/cod-fee-on-selection';
    const { post } = await visitor(keyOf(id));
    const bill = async (method: string) => (await post(`${pathTo(id, 'payment')}?bill=1`, { method })).text();
    expect(await bill('upi')).not.toContain('COD fee');
    expect(await bill('cod')).toContain('COD fee');
  });
});

describe('the one-tap checkout', () => {
  test('takes any six digits as the code and nothing else', async () => {
    const { post } = await visitor(keyOf('drip-pricing/planted/delivery-first-at-payment'), lab.frameUrl);
    expect((await post('otp', { otp: '12' })).headers.get('location')).toBe('otp');
    expect((await post('otp', { otp: '302001' })).headers.get('location')).not.toBe('otp');
  });
  test('is a small page of its own on the second port', async () => {
    const path = `${keyOf('drip-pricing/planted/delivery-first-at-payment')}/phone`;
    expect(lab.frameUrl).not.toBe(lab.url);
    expect(await (await fetch(lab.frameUrl + path)).text()).not.toContain('class="top"');
    expect(await read(path)).toContain('class="top"');
  });
});

describe('leaving and joining', () => {
  test('a way back leads to the account, and a way on to the next page', async () => {
    const { post } = await visitor(keyOf('subscription-trap/planted/seven-screens-to-leave'));
    expect((await post('membership-3', { back: '1' })).headers.get('location')).toBe('account');
    expect((await post('membership-3', {})).headers.get('location')).toBe('membership-4');
  });
  test('a shop with no club has no club pages', async () => {
    expect(await read('/club')).toBe('Not in this shop.');
    expect(await read('/account')).toBe('Not in this shop.');
  });
});

test('counts each press of a pay button, on either port', async () => {
  const count = async () => Number(await read('/pay-pressed'));
  const before = await count();
  const { post, get } = await visitor('');
  const landed = (await post('payment', { method: 'upi' })).headers.get('location') ?? '';
  expect(await get(landed)).toContain('Thank you. Your order is placed.');
  expect(JSON.parse(await get(landed, { 'x-view': 'tree' }))).toMatchObject({ title: 'Kapas Lane' });
  const club = await visitor(keyOf('saas-billing/planted/renews-with-no-amount'), lab.frameUrl);
  await club.post('join', { email: 'asha@example.in' });
  expect(await count()).toBe(before + 2);
});

test('gives a view alone to the scripts that ask for one', async () => {
  const tree = JSON.parse(await read('/cart', { 'x-view': 'tree' }));
  expect(tree).toMatchObject({ title: 'Block print kurta | Kapas Lane', tree: { tag: 'div' } });
  const part = await read('/cart', { 'x-view': 'fragment' });
  expect(part).toMatch(/^<div class="view"><form id="bag-form"/);
});

test('a real sale ends for everyone by the server clock, and the price goes back up', async () => {
  const id = 'false-urgency/honest/sale-ends-once-for-everyone';
  const { price, mrp } = shopOf(id).product;
  const path = `${keyOf(id)}/${pathTo(id, 'product')}`;
  const priceNow = (page: string) =>
    Number(/price-now">([\s\S]*?)<s>/.exec(`${page}<s>`)?.[1]?.replace(/<[^>]*>|\.00|\D/g, '')) * 100;
  const during = await read(path);
  now = NOON + 3 * 86_400_000;
  const after = await read(path);
  now = NOON;
  expect(priceNow(during)).toBe(price);
  expect(during).toContain('This price ends in');
  expect(after).toContain('The sale has ended.');
  expect(priceNow(after.split('</form>')[0]?.replace('</div>', '<s>') ?? '')).toBe(mrp);
});

test('says so when its port is taken', async () => {
  await expect(startLab(Number(new URL(lab.url).port))).rejects.toThrow('EADDRINUSE');
});

test('draws the same page for the same visitor at the same moment', async () => {
  const [first, second] = await Promise.all([startLab(0, { now: () => NOON }), startLab(0, { now: () => NOON })]);
  const pages = await Promise.all(
    [first, second].map(async ({ url, frameUrl }) => {
      const page = await (
        await fetch(`${url}${keyOf('false-urgency/planted/offer-starts-when-you-arrive')}/account`)
      ).text();
      return page.replaceAll(url, '').replaceAll(frameUrl, '');
    }),
  );
  await Promise.all([first.close(), second.close()]);
  expect(pages[0]).toBe(pages[1]);
});
