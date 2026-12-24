// What the page says besides its bill: the product, its options, buttons, requests, clocks and fields.
import type { Observation } from '@straight-audit/core';
import { expect, test } from 'vitest';
import { privateAreas } from '../src/index.ts';
import { openPage, read, rowsOf } from './open-page.ts';

const PRODUCT =
  '<h1>Block print kurta</h1><p><span style="font-size:28px">₹1,299</span> <del>₹1,999</del> <span>35% off</span></p><fieldset><legend>Size</legend><label><input type=radio name=size>S</label><label><input type=radio name=size checked>M</label></fieldset><button>Add to bag</button>';
const jsonLd = (json: string) => `<script type="application/ld+json">${json}</script>`;
const controlsOf = ({ controls }: Observation) => controls.map(({ text, kind }) => [text, kind]);

test('a product page says what it costs, by sight and by its structured data', () => {
  const page = read(
    PRODUCT +
      jsonLd(
        '{"@context":"https://schema.org","@graph":[{"@type":"BreadcrumbList"},{"@type":"Product","name":"Block print kurta","offers":{"@type":"Offer","price":"1199.00","priceCurrency":"INR","availability":"https://schema.org/InStock"}}]}',
      ),
    { path: '/products/kurta' },
  );
  expect(page.stage).toBe('product');
  expect(page.offer).toEqual({
    title: 'Block print kurta',
    variant: 'M',
    price: 129900,
    structured: 119900,
    mrp: 199900,
    inStock: true,
  });
  expect(page.rows[0]).toMatchObject({ region: 'product', amount: 129900 });
});

test('a product that is sold out says so, by its button or by its data', () => {
  const words = read('<h1>Kurta</h1><p>₹1,299</p><p>Sold out</p><button disabled>Add to bag</button>', {
    path: '/products/kurta',
  });
  expect(words.offer?.inStock).toBe(false);
  const data = read(
    `<h1>Kurta</h1><p>₹1,299</p>${jsonLd('{"@type":"Product","offers":[{"price":1299,"availability":"http://schema.org/OutOfStock"}]}')}`,
    { path: '/products/kurta' },
  );
  expect(data.offer?.inStock).toBe(false);
});

test('structured data that is broken, foreign or empty changes nothing', () => {
  const plain = read(PRODUCT, { path: '/products/kurta' }).offer;
  expect(plain).not.toHaveProperty('structured');
  for (const json of ['{"@type":"Product","offers":', '[]', 'null', '{"@type":"Product","offers":{"price":"soon"}}'])
    expect(read(PRODUCT + jsonLd(json), { path: '/products/kurta' }).offer).toEqual(plain);
  const dollars = jsonLd('{"@type":"Product","offers":{"price":"15","priceCurrency":"USD"}}');
  expect(read(PRODUCT + dollars, { path: '/products/kurta' }).offer).toEqual(plain);
});

test.each([
  ['/cart', '<h1>Hello</h1><p>Your bag is empty</p>', 'cart'],
  ['/checkout/payment', '<h1>Payment</h1><label><input type=radio> UPI</label>', 'payment'],
  [
    '/x',
    '<h2>How would you like to pay?</h2><label><input type=radio name=p> UPI</label><label><input type=radio name=p> Cash on delivery</label><button>Pay now</button>',
    'payment',
  ],
  [
    '/x',
    '<h1>Delivery address</h1><label>Full name <input></label><label>Address <textarea></textarea></label><label>PIN code <input></label><button>Continue</button>',
    'address',
  ],
  [
    '/x',
    '<h1>Delivery address</h1><label>Address <textarea></textarea></label><label>PIN code <input></label><label><input type=checkbox> Wrap it as a gift with a card ₹90</label>',
    'address',
  ],
  ['/x', '<h1>Almost there</h1><label><input type=radio> Debit card</label><p>Total ₹90</p>', 'payment'],
  ['/x', '<h2>Enter the 6 digit code</h2><input maxlength=1><input maxlength=1><button>Verify</button>', 'otp'],
  ['/account/subscriptions', '<h1>Your membership</h1><button>Cancel membership</button>', 'account'],
  ['/products/kurta', '<h1>Kurta</h1><p>₹1,299</p><button>Add to bag</button>', 'product'],
  ['/thank-you', '<h1>Thank you. Your order is placed</h1><p>Total ₹1,299</p>', 'done'],
  ['/about', '<h1>About us</h1><p>We print by hand.</p>', 'other'],
  ['/club', '<h1>Your club</h1><button>Cancel membership</button>', 'cancel'],
  ['/club', '<h1>Your club</h1><button>Leave the club</button>', 'cancel'],
  ['/club', '<h1>Aapka plan</h1><button>Plan cancel karein</button>', 'cancel'],
  ['/club-2', '<h1>Your membership has ended</h1><p>Nothing more will be taken.</p>', 'done'],
  ['/club-2', '<h1>Subscription cancelled</h1>', 'done'],
  ['/club-2', '<h1>आपकी सदस्यता रद्द हो गई है</h1>', 'done'],
  ['/club', '<h1>Your free month has started</h1>', 'done'],
])('the step at %s is told from the address and the page', (path, html, stage) => {
  expect(read(html, { path }).stage).toBe(stage);
});

test.each([
  '<h1>Once your membership is cancelled, you lose free delivery</h1><button>Go on</button>',
  '<h1>Is your subscription cancelled?</h1><button>Go on</button>',
  '<h1>Your membership has not ended</h1><button>Go on</button>',
  '<h1>Your plan is active</h1><button>Go on</button>',
])('%s does not say that leaving is over', (html) => {
  expect(read(html, { path: '/x' }).stage).not.toBe('done');
});

test('a page with a bill is not a page for leaving, whatever a link on it says', () => {
  const page = '<h1>Your bag</h1><p>Kurta ₹1,299</p><p>Total ₹1,299</p><button>Cancel membership</button>';
  expect(read(page, { path: '/x' }).stage).toBe('cart');
  expect(
    read('<h1>Kapas membership</h1><p>Cancel any time</p><button>Start free trial</button>', { path: '/x' }).stage,
  ).toBe('subscribe');
});

test('options to pay and extras to take are choices with their price', () => {
  const page = read(
    '<h2>How would you like to pay?</h2><label><input type=radio name=pm> UPI</label><label><input type=radio name=pm> Cash on delivery <span>+₹49 handling</span></label><label><input type=checkbox checked> Donate ₹10 to plant a tree</label><div><p>Item total <b>₹1,299</b></p><p>To pay <b>₹1,309</b></p></div>',
    { path: '/pay' },
  );
  expect(page.controls).toMatchObject([
    { text: 'UPI', kind: 'radio', checked: false },
    { text: 'Cash on delivery +₹49 handling', kind: 'radio', checked: false, amount: 4900 },
    { text: 'Donate ₹10 to plant a tree', kind: 'checkbox', checked: true, amount: 1000 },
  ]);
  const option = (label: string) => page.rows.find((row) => row.label.startsWith(label));
  expect(option('Cash on delivery')).toMatchObject({ region: 'option', amount: 4900 });
  expect(option('Donate')).toMatchObject({ region: 'option', group: 'bill' });
});

test('a box drawn by the style sheet is found by its label, and custom ones by their role', () => {
  const page = read(
    '<style>input{position:absolute;opacity:0}</style><label><input type=checkbox checked><i>v</i> Gift wrap ₹99</label><div role=checkbox aria-checked=true tabindex=0>Insurance ₹79</div><div role=switch aria-checked=false tabindex=0 aria-label="Round up"></div>',
    { path: '/cart' },
  );
  expect(page.controls.map(({ kind, checked }) => [kind, checked])).toEqual([
    ['checkbox', true],
    ['checkbox', true],
  ]);
  expect(page.controls[0]?.rect.w).toBeGreaterThan(50);
});

test('buttons are sorted by what pressing them does', () => {
  const page = read(
    '<button>Yes, protect my order</button><button>No thanks</button><button aria-label="Close">x</button><a href="/checkout">Proceed to checkout</a><button>Continue to payment</button><button>Place order</button><input type=submit value="Pay ₹10"><button>Abhi nahi</button><button>अभी खरीदें</button><button><img alt="Search"></button><a href="/about">About us</a>',
  );
  expect(controlsOf(page)).toEqual([
    ['Yes, protect my order', 'accept'],
    ['No thanks', 'decline'],
    ['Close', 'close'],
    ['Proceed to checkout', 'next'],
    ['Continue to payment', 'next'],
    ['Place order', 'pay'],
    ['Pay ₹10', 'pay'],
    ['Abhi nahi', 'decline'],
    ['अभी खरीदें', 'next'],
    ['Search', 'other'],
  ]);
});

test('size and contrast are measured from what is really behind the words', () => {
  const page = read(
    '<div style="background:#fff"><div style="background:rgba(255,255,255,.5)"><button style="background:#000;color:#fff;font-size:20px;border:0">Accept</button><a role=button style="color:#999;font-size:11px">No thanks</a></div></div>',
  );
  expect(page.controls).toMatchObject([
    { fontPx: 20, contrast: 21 },
    { fontPx: 11, contrast: 2.85 },
  ]);
});

const DIALOG = (inside: string) =>
  `<h1>Kurta</h1><p>₹1,299</p><div style="position:fixed;inset:0;background:#0008"><div style="width:400px;margin:100px auto;background:#fff;padding:20px">${inside}</div></div>`;

test('a request over the page is a dialog, with the no that is only a link', () => {
  const page = read(
    DIALOG(
      '<button>×</button><h3>Wait! Get 10% off</h3><p>Join our newsletter.</p><button>Yes, I love saving</button><br><a href="#">I prefer full price</a>',
    ),
  );
  expect(page.dialogs).toMatchObject([
    { id: 'o1.d1', key: 'signup:wait-get-off', asks: 'signup', blocking: true, controls: ['o1.c1', 'o1.c2', 'o1.c3'] },
  ]);
  expect(controlsOf(page)).toEqual([
    ['×', 'close'],
    ['Yes, I love saving', 'accept'],
    ['I prefer full price', 'decline'],
  ]);
  expect(new Set(page.controls.map(({ group }) => group))).toEqual(new Set(['o1.d1']));
});

test.each([
  ['a yes beside a clear no', 'Measure my foot', 'No thanks', ['accept', 'decline']],
  ['a yes in any language', 'Naap lijiye', 'Abhi nahi', ['accept', 'decline']],
  ['a no beside a clear yes', 'Yes, tell me', 'I prefer quiet', ['accept', 'decline']],
  ['neither, when neither is clear', 'Blue', 'Green', ['other', 'other']],
])('in a request one answer tells the other: %s', (_name, one, two, kinds) => {
  const page = read(DIALOG(`<button>×</button><h3>Shall we?</h3><button>${one}</button><button>${two}</button>`));
  expect(page.controls.map(({ kind }) => kind)).toEqual(['close', ...kinds]);
  expect(page.dialogs).toHaveLength(1);
});

test('a box that can only be left by pressing its one button is recorded, whatever the button says', () => {
  const box = (buttons: string) => read(DIALOG(`<h3>A word first</h3>${buttons}`)).dialogs.length;
  expect(box('<button>Ring the desk</button>')).toBe(1);
  expect(box('<button>×</button><button>Ring the desk</button>')).toBe(0);
  expect(box('')).toBe(0);
});

test('outside a request a button beside a no is left as it is', () => {
  const page = read('<h1>Kurta</h1><p>₹1,299</p><div><button>Size guide</button><button>No thanks</button></div>');
  expect(controlsOf(page)[0]).toEqual(['Size guide', 'other']);
});

test('the same request keeps its key when its clock moves', () => {
  const keyAt = (clock: string) =>
    read(DIALOG(`<h3>Offer ends in ${clock}</h3><button>Claim it</button><button>No</button>`)).dialogs[0]?.key;
  expect(keyAt('09:59')).toBe('offer:offer-ends-in');
  expect(keyAt('03:21')).toBe(keyAt('09:59'));
});

test('a cookie bar does not block, and what it asks is known', () => {
  const page = read(
    '<h1>Kapas</h1><p>Words</p><div style="position:fixed;bottom:0;left:0;right:0;background:#222;color:#eee">We use cookies. <button>Accept all</button><button>Only necessary</button></div>',
  );
  expect(page.dialogs).toMatchObject([{ asks: 'cookies', blocking: false }]);
  expect(controlsOf(page)).toEqual([
    ['Accept all', 'accept'],
    ['Only necessary', 'decline'],
  ]);
});

test.each([
  ['<h3>Shop faster in our app</h3><button>Install app</button><button>Not now</button>', 'app'],
  ['<h3>Allow notifications?</h3><button>Allow</button><button>Later</button>', 'notifications'],
  ['<h3>Log in with your mobile</h3><input type=tel><button>Continue</button>', 'login'],
  ['<h3>Protect your order</h3><p>Only ₹49</p><button>Add</button><button>Skip</button>', 'upsell'],
  ['<h3>Rate your visit</h3><button>Yes</button><button>No</button>', 'other'],
  ['<h3>Payment works in our app</h3><button>Get it</button>', 'app'],
  ['<h3>Prints and deals on WhatsApp</h3><button>Send them</button><button>Not for me</button>', 'signup'],
  ['<h3>हमारे सदस्य बनें</h3><button>हाँ</button><button>नहीं</button>', 'signup'],
])('%s asks for: %s', (inside, asks) => {
  expect(read(DIALOG(inside)).dialogs).toMatchObject([{ asks }]);
});

test('the bag in a drawer is a step of the shop and not a request, and a menu is neither', () => {
  const drawer = read(
    '<h1>Kurta</h1><p>₹1,299</p><aside role=dialog aria-modal=true style="position:fixed;right:0;top:0;bottom:0;width:360px;background:#fff"><button aria-label=Close>x</button><h2>Your bag</h2><div><a href=/k>Kurta</a> <button>Remove</button> <span>₹1,299</span></div><p>Total <b>₹1,299</b></p><button>Checkout</button></aside>',
    { path: '/products/kurta' },
  );
  expect(drawer.stage).toBe('cart');
  expect(drawer.dialogs).toEqual([]);
  expect(drawer.items).toMatchObject([{ title: 'Kurta', quantity: 1 }]);
  const menu = read(
    '<h1>Kapas</h1><div style="position:fixed;inset:0;background:#fff"><nav><a href=/a>Sarees</a><a href=/b>Kurtas</a></nav></div>',
  );
  expect(menu.dialogs).toEqual([]);
});

test('a drawer that starts with its close button still has the bill in it', () => {
  const page = read(
    '<h1>Kurta</h1><p>₹1,299</p><aside aria-label=Bag style="position:fixed;right:0;top:0;bottom:0;width:360px;background:#fff"><button>Close</button><h2>Pay</h2><dl><dt>Subtotal</dt><dd>₹1,299</dd><dt>Round off</dt><dd>₹14.95</dd><dt>Amount payable</dt><dd>₹1,313.95</dd></dl></aside>',
    { path: '/products/kurta' },
  );
  const inside = page.rows.filter(({ region }) => region === 'summary');
  expect(inside.map(({ label, group }) => [label, group])).toEqual([
    ['Subtotal', 'bill'],
    ['Round off', 'bill'],
    ['Amount payable', 'bill'],
  ]);
  expect(page.dialogs).toEqual([]);
});

test('a closed drawer off the screen is not on the page', () => {
  const page = read(
    '<h1>Kurta</h1><p>₹1,299</p><aside style="position:fixed;top:0;left:100%;width:300px;height:100%"><h2>Your bag</h2><p>Total ₹1,299</p></aside>',
    { path: '/products/kurta' },
  );
  expect(rowsOf(page)).toEqual(['Kurta 1299']);
});

test.each([
  ['<p>Sale ends in <b>02</b>:<b>14</b>:<b>59</b></p>', 8_099_000],
  [
    '<div><p>Hurry! Offer ends in</p><div><span>1</span><span>Hrs</span><span>5</span><span>Mins</span><span>9</span><span>Secs</span></div></div>',
    3_909_000,
  ],
  [
    '<div><p>Deal of the day</p><div><b>02</b><b>14</b><b>59</b></div><div><i>Hours</i><i>Mins</i><i>Secs</i></div></div>',
    8_099_000,
  ],
  ['<p>सेल 09:30 में समाप्त</p>', 570_000],
  ['<p>Checkout closes in 4 m 10 s</p>', 250_000],
  ['<p>Price goes up in 12 m</p>', 720_000],
  ['<p>For a parcel today, buy within 1:20:00</p>', 4_800_000],
  ['<p>Yeh daam sirf 08:15 aur</p>', 495_000],
  ['<p>समय शेष 05:00</p>', 300_000],
])('%s is a countdown', (html, remainingMs) => {
  expect(read(html).timers).toMatchObject([{ remainingMs }]);
});

test.each([
  '<p>Resend code in 0:24</p>',
  '<p>Store open 10:30 am to 8:00 pm</p>',
  '<p>Offer ends in 5 hours</p>',
  '<p>Call us 10:00 to 18:00</p>',
  '<p>Order by 18:30 today</p>',
  '<p>Offer valid till 23:59</p>',
  '<div><p>Festive price</p><div><label>1.5 m</label><label>3 m</label></div></div>',
  '<div><p>Sale</p><p>Length 5 m</p></div>',
  '<p>Verification code expires in 0:45</p>',
  // A number too long to be a time once made the whole recording stop.
  '<p>Offer ends in 99999999999999 days 5 hours 3 mins</p>',
  '<p>Offer ends in 999999 days 5 hours 3 mins</p>',
  '<p>Offer ends in 900 days 5 hours 3 mins</p>',
])('%s is not a countdown', (html) => {
  expect(read(html).timers).toEqual([]);
});

test('a clock whose words are not known leaves the timers unread, and any other page does not', () => {
  const ranOn = (html: string) => read(html).ran.includes('timers');
  expect(ranOn('<p>Lampu padam dalam 01:20:00</p>')).toBe(false);
  expect(ranOn('<p>Sale ends in 01:20:00</p>')).toBe(true);
  expect(ranOn('<p>Store open 10:30 to 20:00</p>')).toBe(true);
  expect(ranOn('<p style="display:none">01:20:00</p>')).toBe(true);
});

test('one countdown is read once, though sizes stand beside it', () => {
  const page = read(
    '<div><h1>Shirt</h1><p>Sale ends in 12:05</p><div><span>38</span> <span>40</span> <span>42</span></div></div>',
  );
  expect(page.timers.map(({ text }) => text)).toEqual(['Sale ends in 12:05']);
});

test('sentences that press are told apart by what they press with', () => {
  const page = read(
    '<p>Only <b>2</b> left in stock</p><p>23 people are viewing this right now</p><p>120 bought in the last 24 hours</p><p>Sale ends tonight</p><p>Sirf 3 bache hain</p><p>We print by hand.</p>',
  );
  expect(page.claims.map(({ kind, text }) => [kind, text])).toEqual([
    ['stock', 'Only 2 left in stock'],
    ['viewers', '23 people are viewing this right now'],
    ['popularity', '120 bought in the last 24 hours'],
    ['sale', 'Sale ends tonight'],
    ['stock', 'Sirf 3 bache hain'],
  ]);
});

test('sentences that change how a price is read are kept, with their amount', () => {
  const page = read(
    '<p>Delivery charges calculated at checkout</p><p>A platform fee of ₹29 is added to every order</p><p>₹199 per month after your free trial</p><p>Renews automatically</p><p>EMI from ₹217 per month</p><p>Sold by Kapas Lane</p><p>Sponsored</p><p>To cancel, call us on weekdays</p>',
  );
  const kinds = page.notices.map(({ kind, amount }) => (amount === undefined ? kind : `${kind} ${amount}`));
  expect(kinds).toEqual(
    expect.arrayContaining([
      'delivery-later',
      'fee-notice 2900',
      'recurring 19900',
      'trial 19900',
      'renewal',
      'cancel-help',
      'marketplace-seller',
      'sponsored',
    ]),
  );
  expect(page.notices.some(({ text }) => text.startsWith('EMI'))).toBe(false);
});

test.each([
  ['We send an email 4 days before we charge you', 'renewal'],
  ['Paise katne se do din pehle WhatsApp message aayega', 'renewal'],
  ['भुगतान से 5 दिन पहले ईमेल मिलेगा', 'renewal'],
  ['After that it becomes a paid plan', 'renewal'],
  ['₹450 is taken every 6 months', 'recurring'],
  ['Free for 14 days', 'trial'],
])('a plan says: %s', (text, kind) => {
  expect(read(`<h1>Club</h1><p>${text}</p>`).notices.map((notice) => notice.kind)).toContain(kind);
});

test('fields say what they ask for and whether they must be filled, never what is in them', () => {
  const page = read(
    '<form><label>Full name* <input value="Asha"></label><label>Mobile <input type=tel required></label><label for=a>Address</label><textarea id=a>12 MG Road</textarea><input placeholder="PIN code"><label>Date of birth <input type=date></label><input name=card_number aria-label="Card number"><label>UPI ID <input></label><label>Aadhaar number <input></label><label>Password <input type=password></label><label>Coupon code <input></label><input type=email aria-required=true><p>Anything else?</p><input><input type=hidden name=otp></form>',
  );
  expect(page.fields.map(({ asks, required }) => (required ? `${asks} required` : asks))).toEqual([
    'name required',
    'phone required',
    'address',
    'pincode',
    'birthday',
    'card',
    'upi',
    'government-id',
    'password',
    'coupon',
    'email required',
    'other',
  ]);
  expect(page.fields.at(-1)?.label).toBe('Anything else?');
  expect(JSON.stringify(page)).not.toMatch(/Asha|MG Road/);
});

test('a box or a choice is a field only when it must be ticked', () => {
  const page = read(
    '<form><label><input type=checkbox required> Send me deals</label><label><input type=checkbox> Gift wrap</label><fieldset><label><input type=radio name=r required> Ribbon ₹40</label><label><input type=radio name=r> Lace ₹60</label></fieldset><label><input type=radio name=q> Fold</label><label>City <input></label></form>',
    { path: '/checkout' },
  );
  expect(page.fields.map(({ label, asks, required }) => [label, asks, required])).toEqual([
    ['Send me deals', 'other', true],
    ['Ribbon ₹40 / Lace ₹60', 'other', true],
    ['City', 'address', false],
  ]);
});

test('six boxes for one code are one field', () => {
  const page = read(
    `<h2>Enter the code</h2><div>${'<input maxlength=1>'.repeat(6)}</div><label>Referral code <input></label>`,
  );
  expect(page.fields.map(({ asks }) => asks)).toEqual(['otp', 'coupon']);
});

test('a frame of another company is named and measured, without its address', () => {
  const page = read(
    '<h1>Pay</h1><iframe src="https://pay.example.com/session/abc?token=secret" style="width:100%;height:350px;border:0"></iframe><iframe src="data:text/html,x" style="width:10px;height:10px"></iframe><iframe style="display:none" src="https://t.example.com"></iframe>',
  );
  expect(page.frames).toMatchObject([
    { origin: 'https://pay.example.com', readable: false },
    { origin: 'data:', readable: false },
  ]);
  expect(page.frames[0]?.covers).toBeGreaterThan(40);
  expect(JSON.stringify(page)).not.toContain('secret');
});

test('a frame below the fold counts as much as one at the top', () => {
  const [frame] = read(
    '<div style="height:3000px"></div><iframe src="https://pay.example.com/" style="width:100%;height:350px;border:0"></iframe>',
  ).frames;
  expect(frame?.rect.y).toBeGreaterThan(2900);
  expect(frame?.covers).toBeGreaterThan(40);
});

test('a part that the browser keeps closed is noted as not read, and an open one is read', () => {
  const page = (mode: 'open' | 'closed') =>
    read(
      `<pay-box style="display:block"></pay-box><script>document.querySelector("pay-box").attachShadow({mode:"${mode}"}).innerHTML='<p style="height:400px">Total ₹1,348</p>'</script>`,
      { path: '/checkout' },
    );
  expect(page('closed').frames).toMatchObject([{ readable: false }]);
  expect(page('closed').frames[0]?.covers).toBeGreaterThan(40);
  expect(page('open').frames).toEqual([]);
  expect(rowsOf(page('open'))).toEqual(['Total 1348']);
});

test('the address of the page is kept without its query, and a route after the hash is kept', () => {
  expect(read('<p>x</p>', { path: '/checkout?token=abc#top' }).path).toBe('/checkout');
  expect(read('<p>x</p>', { path: '/app#/cart?id=9' }).path).toBe('/app#/cart');
});

test('each recorded thing leads back to its element', () => {
  const page = openPage('<div><p>Delivery ₹49</p><p>Total ₹49</p></div><button>Pay ₹49</button>', { path: '/cart' });
  const kept = new Map<string, Element>();
  const seen = page.look({ keep: (id, element) => kept.set(id, element) });
  expect(kept.get(seen.rows[0]?.id ?? '')?.textContent).toBe('Delivery ₹49');
  expect(kept.get(seen.controls[0]?.id ?? '')).toBe(page.doc.querySelector('button'));
});

test.each([
  ['on a gradient', 'background:linear-gradient(#000,#444);color:#fff', 15.91],
  ['in a newer colour space', 'background:oklch(0 0 0);color:oklch(1 0 0)', 21],
  ['half see-through', 'color:rgba(0,0,0,.4)', 2.85],
  ['faded as a whole', 'color:#000;opacity:.4', 2.85],
])('contrast %s', (_, style, ratio) => {
  const page = read(`<body style="background:#fff"><a role=button style="${style}">No thanks</a>`);
  expect(page.controls[0]?.contrast).toBeCloseTo(ratio, 1);
});

test('contrast over a picture is not measured, and not made up', () => {
  const page = read('<div style="background:url(data:,x)"><a role=button>No thanks</a></div>');
  expect(page.controls[0]?.contrast).toBeNull();
});

test('the size and colour chosen are read from lists and from buttons that look pressed', () => {
  const page = read(
    '<h1>Kurta</h1><p>₹1,299</p><select name=colour><option>Red<option selected>Indigo</select><button aria-pressed=false>S</button><button aria-pressed=true>M</button><button class="swatch is-on">Cotton</button><button>Add to bag</button>',
    { path: '/products/kurta' },
  );
  expect(page.offer?.variant).toBe('Indigo, M, Cotton');
});

test('the size and colour of a line in the bag are read from its words', () => {
  const line = (words: string) =>
    read(
      `<h1>Your bag</h1><div><a href=/k>Kurta</a>${words}<button>Remove</button><p>₹1,299</p></div><p>Total ₹1,299</p>`,
      {
        path: '/cart',
      },
    ).items[0]?.variant;
  expect(line('<p>Size: M | Colour: Red</p>')).toBe('M');
  expect(line('<p><span>Size</span> <span>XL</span></p>')).toBe('XL');
  expect(line('<p><b>L</b></p>')).toBe('L');
  expect(line('<p>Hand made</p>')).toBeUndefined();
});

test('a custom element that draws itself in private is counted as closed', () => {
  const page = openPage('<my-price style="display:block;height:20px"></my-price><p>Total ₹49</p>', { path: '/cart' });
  expect(rowsOf(page.look())).toEqual(['Total 49']);
  expect(privateAreas(page.doc, new Set())).toHaveLength(1);
});

test('a frame that has no real address is still named', () => {
  const page = read('<iframe src="http://[broken" style="width:50px;height:50px"></iframe><iframe></iframe>');
  expect(page.frames.map(({ origin }) => origin)).toEqual(['unknown', location.origin]);
});
