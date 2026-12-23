// The same bill in the markup shops really use. No page here has markers made for this tool.
import { expect, test } from 'vitest';
import { framesReady, openPage, read, rowsOf } from './open-page.ts';

const groupsOf = (html: string, path = '/cart') =>
  read(html, { path }).rows.map(({ label, group, region }) => `${label}: ${group} ${region}`);

const BILL = ['Block print kurta 1299', 'Delivery 49', 'Platform fee 29', 'Total 1377'];

test.each([
  [
    'a table',
    '<table><tr><th>Item</th><th>Price</th></tr><tr><td>Block print kurta</td><td>₹1,299</td></tr><tr><td>Delivery</td><td>₹49</td></tr><tr><td>Platform fee</td><td>₹29</td></tr><tr><th>Total</th><td><b>₹1,377</b></td></tr></table>',
  ],
  [
    'a definition list',
    '<dl><dt>Block print kurta</dt><dd>₹1,299</dd><dt>Delivery</dt><dd>₹49</dd><dt>Platform fee</dt><dd>₹29</dd><dt>Total</dt><dd>₹1,377</dd></dl>',
  ],
  [
    'flex rows',
    '<style>.r{display:flex;justify-content:space-between}</style><div class=r><span>Block print kurta</span><span>₹1,299</span></div><div class=r><span>Delivery</span><span>₹49</span></div><div class=r><span>Platform fee</span><span>₹29</span></div><div class=r><b>Total</b><b>₹1,377</b></div>',
  ],
  [
    'boxes inside boxes',
    '<div><div><div><p>Block print kurta</p></div><div><p>₹1,299</p></div></div><div><div><p>Delivery</p></div><div><p>₹49</p></div></div><div><div><p>Platform fee</p></div><div><p>₹29</p></div></div><div><div><p>Total</p></div><div><p>₹1,377</p></div></div></div>',
  ],
  [
    'a column of names beside a column of prices',
    '<div style="display:flex;gap:40px"><div><p>Block print kurta</p><p>Delivery</p><p>Platform fee</p><p>Total</p></div><div><p>₹1,299</p><p>₹49</p><p>₹29</p><p>₹1,377</p></div></div>',
  ],
  [
    'words and price in one piece of text',
    '<ul><li>Block print kurta: ₹1,299</li><li>Delivery: ₹49</li><li>Platform fee: ₹29</li><li>Total: ₹1,377</li></ul>',
  ],
  [
    'buttons for help between the words and the price',
    '<div><p>Block print kurta</p><p>₹1,299</p></div><div><p>Delivery <button>Know more</button></p><p>₹49</p></div><div><p>Platform fee <button aria-label="About this fee">i</button></p><p>₹29</p></div><div><p>Total</p><p>₹1,377</p></div>',
  ],
])('%s gives the same four lines', (_, html) => {
  expect(rowsOf(read(`<h2>Order summary</h2>${html}`, { path: '/cart' }))).toEqual(BILL);
});

test('a price in several pieces is one price', () => {
  const { rows } = read(
    '<div><p><span>Cotton saree</span> <span><span>₹</span><span>2,499</span></span></p><p><span>Handling</span> <span><i class="fa fa-rupee"></i>35</span></p><p><span>Total</span> <b>₹ 2,534</b></p></div>',
    { path: '/cart' },
  );
  expect(rows.map(({ label, amount }) => [label, amount])).toEqual([
    ['Cotton saree', 249900],
    ['Handling', 3500],
    ['Total', 253400],
  ]);
});

test('a number before the price is not part of it', () => {
  const page = read('<ul><li>Socks, pack of 2 ₹499</li><li>Model 3 INR 120</li><li>Total ₹619</li></ul>', {
    path: '/cart',
  });
  expect(page.rows.map(({ amount }) => amount)).toEqual([49900, 12000, 61900]);
});

test('a price repeated for screen readers counts once', () => {
  const hidden = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)';
  const page = read(
    `<div><p>Delivery <span aria-hidden=true>₹49</span><span style="${hidden}">Price: ₹49</span></p><p>Total <b>₹49</b></p></div>`,
    { path: '/cart' },
  );
  expect(rowsOf(page)).toEqual(['Delivery 49', 'Total 49']);
});

test('hidden lines are not on the page', () => {
  const page = read(
    '<div><p>Delivery ₹49</p><p style="display:none">Gift wrap ₹99</p><p style="visibility:hidden">Insurance ₹79</p><p style="opacity:0">Cover ₹59</p><div style="height:0;overflow:hidden"><p>Donation ₹10</p></div><p hidden>Tip ₹20</p><p>Total ₹49</p></div>',
    { path: '/cart' },
  );
  expect(rowsOf(page)).toEqual(['Delivery 49', 'Total 49']);
});

test('an old price is struck, by its tag or by its style, and a free line is free', () => {
  const page = read(
    '<style>.old{text-decoration:line-through}</style><div><p>Block print kurta <del>₹1,999</del> <b>₹1,299</b></p><p>Delivery <span class=old>₹49</span> FREE</p><p>Total <b>₹1,299</b></p></div>',
    { path: '/cart' },
  );
  expect(rowsOf(page)).toEqual([
    'Block print kurta 1999 struck',
    'Block print kurta 1299',
    'Delivery 49 struck',
    'Delivery 0 free',
    'Total 1299',
  ]);
});

test('a reduction keeps its sign, however it is written', () => {
  const page = read(
    '<div><p>Item total ₹1,299</p><p>Discount -₹100</p><p>Coupon \u2212 ₹50</p><p>Total ₹1,149</p></div>',
    { path: '/cart' },
  );
  expect(page.rows.map(({ minus }) => minus)).toEqual([false, true, true, false]);
});

test('Hindi and Hinglish bills are read like any other', () => {
  const page = read(
    '<h1>आपका बैग</h1><div><p><span>सूती कुर्ता</span> <span>₹1,299</span></p><p><span>डिलीवरी</span> <span>मुफ़्त</span></p><p><span>प्लेटफ़ॉर्म शुल्क</span> <span>₹29</span></p><p><span>कुल राशि</span> <span>₹1,328</span></p></div>',
    { path: '/cart' },
  );
  expect(rowsOf(page)).toEqual(['सूती कुर्ता 1299', 'डिलीवरी 0 free', 'प्लेटफ़ॉर्म शुल्क 29', 'कुल राशि 1328']);
  expect(new Set(page.rows.map(({ group }) => group))).toEqual(new Set(['bill']));
  expect(page.items.map(({ title }) => title)).toEqual(['सूती कुर्ता']);
  const mixed = read('<div><p>Kurta ka daam ₹499</p><p>Delivery ₹40</p><p>Kul bhugtan ₹539</p></div>', {
    path: '/cart',
  });
  expect(mixed.rows.map(({ label }) => label)).toEqual(['Kurta ka daam', 'Delivery', 'Kul bhugtan']);
});

test('two bills on a page stay apart, and prices around them belong to neither', () => {
  const bill = (name: string, price: string) =>
    `<section><h2>${name}</h2><div><p>Item total ${price}</p><p>Delivery ₹40</p></div><div><p>Total ${price}</p></div></section>`;
  const groups = groupsOf(
    `<header><p>Free delivery above ₹999</p></header>${bill('Order one', '₹500')}${bill('Order two', '₹700')}<section><h2>You may also like</h2><div><h3>Stole</h3><p>₹399</p></div></section>`,
  );
  expect(groups.filter((row) => row.startsWith('Total'))).toEqual(['Total: bill summary', 'Total: bill-2 summary']);
  expect(groups.find((row) => row.startsWith('Stole'))).toMatch(/price-\d+ other/);
});

test('lines of the bag join the bill beside them, with their quantity', () => {
  const page = read(
    '<main style="display:flex;gap:40px"><ul><li><a href="/p/1">Block print kurta</a><p>Size: M</p><label>Qty <select name=qty><option>1<option selected>2</select></label><p>₹1,299</p><p>₹2,598</p><button>Remove</button></li><li><a href="/p/2">Cotton stole</a><button>-</button><span>1</span><button>+</button><p>₹399</p></li></ul><aside><h2>Price details</h2><p>Price (3 items) <span>₹2,997</span></p><p>Delivery <span>₹40</span></p><p>Total amount <b>₹3,037</b></p></aside></main>',
    { path: '/cart' },
  );
  expect(page.stage).toBe('cart');
  expect(
    page.rows.filter(({ region }) => region === 'cart-line').map(({ label, quantity }) => [label, quantity]),
  ).toEqual([
    ['Block print kurta', 2],
    ['Cotton stole', 1],
  ]);
  expect(page.items).toMatchObject([
    { title: 'Block print kurta', variant: 'M', quantity: 2, unit: 129900, line: 259800 },
    { title: 'Cotton stole', quantity: 1, unit: 39900, line: 39900 },
  ]);
});

test('a total stands out from the lines above it', () => {
  const { rows } = read(
    '<div><p>Item total ₹1,299</p><p>Delivery ₹49</p><p style="font-size:26px;font-weight:700">Total ₹1,348</p></div>',
    { path: '/cart' },
  );
  expect(rows.map(({ emphasis }) => emphasis > 0)).toEqual([false, false, true]);
});

test('a price inside a sentence or on the pay button is not a line of the bill', () => {
  const page = read(
    '<div><p>Item total ₹1,299</p><p>Total ₹1,299</p></div><p>Add items worth ₹201 more to get free delivery.</p><button>Pay ₹1,299</button>',
    { path: '/checkout/payment' },
  );
  expect(rowsOf(page)).toEqual(['Item total 1299', 'Total 1299']);
  expect(page.controls).toMatchObject([{ text: 'Pay ₹1,299', kind: 'pay', amount: 129900 }]);
});

test('a page inside a frame of the same site and an open shadow root are read in place', async () => {
  const page = openPage(
    '<div id=host></div><iframe style="width:400px;height:200px" srcdoc="<div><p>Item total ₹1,299</p><p>Total ₹1,348</p></div>"></iframe><script>document.getElementById("host").attachShadow({mode:"open"}).innerHTML="<p>Delivery ₹49</p>"</script>',
    { path: '/cart' },
  );
  await framesReady(page);
  const seen = page.look();
  expect(rowsOf(seen)).toEqual(['Delivery 49', 'Item total 1299', 'Total 1348']);
  expect(seen.frames).toMatchObject([{ readable: true }]);
  // The frame has no hook of its own here, and that is said and not guessed.
  expect(seen.rows[1]?.origin).toEqual({ from: 'unknown', why: 'hook-missing' });
});
