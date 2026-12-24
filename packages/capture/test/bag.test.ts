// The bag as shops really write it down: often with nothing to press, and beside other prices that look like it.
import { expect, test } from 'vitest';
import { read, rowsOf } from './open-page.ts';

const LAMP = '<article><h3>Brass table lamp</h3><p>Antique, 30 cm</p><p>Qty: 1</p><p>₹2,150</p></article>';
const BILL =
  '<section><p>Order value <b>₹2,150</b></p><p>Shipping <b>₹90</b></p><p>Amount payable <b>₹2,240</b></p></section>';
const DRAWER = (inside: string) =>
  `<div style="position:fixed;inset:0;background:#0008"><div style="width:400px;margin:0 0 0 auto;height:100%;background:#fff">${inside}</div></div>`;
const regionsOf = (page: ReturnType<typeof read>) =>
  page.rows.map(({ label, region, group }) => `${label}: ${region} ${group}`);

test('a line with nothing to press is a line of the bag, named by its heading', () => {
  const page = read(`<h1>Shopping cart</h1><main>${LAMP}${BILL}</main>`, { path: '/x' });
  expect(page.items).toMatchObject([{ title: 'Brass table lamp', quantity: 1, unit: 215000 }]);
  expect(regionsOf(page)[0]).toBe('Brass table lamp: cart-line bill');
  expect(page.rows.slice(1).map(({ region }) => region)).toEqual(['summary', 'summary', 'summary']);
});

test.each([
  ['in Hinglish', 'Aapka cart', 'Kitne: 1', 'Saamaan ka total'],
  ['in Hindi', 'आपका कार्ट', 'मात्रा: 1', 'सामान की कीमत'],
])('the bag is read %s, and the sum of the goods is not one of them', (_name, head, quantity, sum) => {
  const page = read(
    `<h1>${head}</h1><ul><li><h3>Brass table lamp</h3><p>Antique, 30 cm</p><p>${quantity}</p><p>₹2,150</p></li></ul><section><p>${sum} <b>₹2,150</b></p><p>Kul bhugtan <b>₹2,150</b></p></section>`,
    { path: '/x' },
  );
  expect(page.items.map(({ title }) => title)).toEqual(['Brass table lamp']);
  expect(new Set(page.rows.map(({ group }) => group))).toEqual(new Set(['bill']));
});

test('a line that does not say how many is known by the page that says it is the bag', () => {
  const line = '<ul><li><a href="/p/9">Brass table lamp</a><p>Antique, 30 cm</p><p>₹2,150</p></li></ul>';
  expect(read(`<h1>Your basket (1)</h1>${line}${BILL}`, { path: '/x' }).items).toHaveLength(1);
  expect(read(`<h1>Where should we deliver?</h1>${line}${BILL}`, { path: '/x' }).items).toEqual([]);
});

test('a bag drawn as a table is read by its rows', () => {
  const table =
    '<table><tr><th>Item</th><th>How many</th><th>Price</th></tr><tr><td>Brass table lamp</td><td>2</td><td>₹4,300</td></tr><tr><td>Lamp oil</td><td>1</td><td>₹180</td></tr></table>';
  const bill = '<table><tr><td>Items total</td><td>₹4,480</td></tr><tr><th>To pay</th><td>₹4,480</td></tr></table>';
  const page = read(`<h1>My basket</h1>${table}${bill}`, { path: '/x' });
  expect(page.items.map(({ title, quantity }) => [title, quantity])).toEqual([
    ['Brass table lamp', 2],
    ['Lamp oil', 1],
  ]);
});

test('what is only offered beside the bag is not in it', () => {
  const offers = [
    '<div><h3>Lamp oil</h3><p>₹180</p><button>Add</button></div>',
    '<label><input type=checkbox> <b>Lamp oil</b> ₹180</label>',
    '<section><h2>You may also like</h2><div><h3>Lamp oil</h3><p>Qty: 1</p><p>₹180</p></div></section>',
  ];
  for (const offer of offers) {
    const page = read(`<h1>Your cart</h1><main>${LAMP}${offer}${BILL}</main>`, { path: '/x' });
    expect(page.items.map(({ title }) => title)).toEqual(['Brass table lamp']);
  }
});

test.each([
  ['Antique, 30 cm', 'Antique, 30 cm'],
  ['UK 8', 'UK 8'],
  ['4 to 5 years', '4 to 5 years'],
  ['Colour: Antique', 'Antique'],
  ['Made by hand. Ships in 3 days.', undefined],
  ['3', undefined],
])('%j under the name is read as the variant %j', (remark, variant) => {
  const line = `<article><h3>Brass lamp, small</h3><p>${remark}</p><p>Qty: 1</p><p>₹2,150</p></article>`;
  const [item] = read(`<h1>Your cart</h1><main>${line}${BILL}</main>`, { path: '/x' }).items;
  expect([item?.title, item?.variant]).toEqual(['Brass lamp, small', variant]);
});

const FORM = (between: string) =>
  `<main><h1>Brass table lamp</h1><p><span style="font-size:26px">₹2,150</span> <s>₹2,900</s></p><label>Quantity <select name=quantity><option>1<option>2</select></label>${between}<button>Add to cart</button></main>`;

test.each([
  ['a charge', '<p>Shipping ₹90 all over India</p>'],
  ['another price', '<p>Bulb ₹60 sold on its own</p>'],
  ['nothing', ''],
])('a product that asks how many keeps its price when %s stands beside it', (_name, between) => {
  const page = read(FORM(between), { path: '/x' });
  expect(page.stage).toBe('product');
  expect(page.offer).toMatchObject({ title: 'Brass table lamp', price: 215000, mrp: 290000 });
  expect(page.items).toEqual([]);
});

test('a drawer holds the bag, and the page under it is not in the bill', () => {
  const page = read(FORM('<p>Shipping ₹90 all over India</p>') + DRAWER(`<h2>Your cart</h2>${LAMP}${BILL}`), {
    path: '/x',
  });
  expect(page.items.map(({ title }) => title)).toEqual(['Brass table lamp']);
  const inBill = page.rows.filter(({ group }) => group === 'bill');
  expect(inBill.map(({ amount }) => amount)).toEqual([215000, 215000, 9000, 224000]);
});

test('a name set apart wins over the colour that stands nearer to the price', () => {
  const line = '<div><h4>Brass table lamp</h4><p>Antique finish</p><p>₹2,150</p></div>';
  const page = read(`<h1>Payment</h1><div>${line}<p>Shipping ₹90</p><p>Total ₹2,240</p></div>`, { path: '/x' });
  expect(rowsOf(page)).toEqual(['Brass table lamp 2150', 'Shipping 90', 'Total 2240']);
  const sum = '<h1>Payment</h1><div><h3>Price details</h3><div>Total</div><div>₹2,240</div></div>';
  expect(rowsOf(read(sum, { path: '/x' }))).toEqual(['Total 2240']);
});

test('a page with a thousand lines, totals and add buttons is still read in time', () => {
  const long = 'order ka 1 in your bag, express '.repeat(300);
  const line = (at: number) =>
    `<li><h3>Jar ${at}</h3><p>4 to 5, ${at} g</p><input type="number" aria-label="Quantity" value="1"><b>₹${at + 90}</b></li>`;
  const extra = (at: number) => `<div><p>Lid ${at}</p><p>₹${at + 20}</p><button>Add to bag</button></div>`;
  const sum = (at: number) => `<p><span>Total</span> <span>₹${at + 900}</span></p>`;
  const many = (one: (at: number) => string) => Array.from({ length: 1000 }, (_, at) => one(at)).join('');
  const html = `<h1>${long}</h1><h1>Your bag</h1><ul>${many(line)}</ul>${many(extra)}${many(sum)}<p>${long} ₹49</p>`;
  const started = performance.now();
  expect(read(html, { path: '/x' }).items.length).toBeGreaterThan(0);
  expect(performance.now() - started).toBeLessThan(10_000);
});
