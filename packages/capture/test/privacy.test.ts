// What a shopper typed must not come out of this package, however the page repeats it.
import { observation, type Rect } from '@straight-audit/core';
import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { paintOut, privateAreas } from '../src/index.ts';
import { createMemory } from '../src/privacy/memory.ts';
import { framesReady, openPage, read } from './open-page.ts';

const typed = new Set([
  'Meenakshi Raghunathan',
  '9876543210',
  '42 Lotus Lane, Indiranagar, Bengaluru',
  '4111 1111 1111 1234',
  'meena.r@example.com',
  '583920',
]);
const PRIVATE = /meenakshi|raghunathan|98765|43210|lotus|indiranagar|bengaluru|4111|1234|meena|583920/i;

test.each([
  ['as it was typed', 'Hello Meenakshi Raghunathan'],
  ['by first name', 'Thanks, Meenakshi!'],
  ['in capitals', 'MEENAKSHI RAGHUNATHAN'],
  ['with a country code and spaces', 'Call +91 98765 43210 before delivery'],
  ['with dashes', 'Phone: 98765-43210'],
  ['in parts of an address', '<span>42 Lotus Lane</span><br><span>Indiranagar</span>'],
  ['split by tags', 'Sent to 98<b>765</b>432<i>10</i> now'],
  ['as the end of a card', 'Card ending 1234'],
  ['behind stars', 'xxxx xxxx xxxx 1234 and ******3210'],
  ['as an address for mail', 'Receipt sent to meena.r@example.com'],
  ['as a code', 'You entered 5 8 3 9 2 0'],
  ['in a button', '<button>Deliver to Meenakshi</button>'],
  ['in a label', '<label><input type=checkbox> Save 98765 43210 for next time</label>'],
  ['in a description', '<button aria-label="Edit address of Meenakshi Raghunathan"></button>'],
  [
    'in a dialog',
    '<div role=dialog style="position:fixed;inset:20%"><p>Is 9876543210 right?</p><button>Yes</button></div>',
  ],
  ['in a price line', '<p>Gift for Meenakshi Raghunathan ₹1,299</p>'],
  ['in the title', '<title>Meenakshi Raghunathan, your bag</title>'],
])('an echo %s is masked', (_, html) => {
  const page = openPage(`<h1>Checkout</h1>${html}<p>Total ₹1,299</p>`, { path: '/checkout' });
  const seen = JSON.stringify(page.look({ typed }));
  expect(seen).not.toMatch(PRIVATE);
  expect(seen).toContain('129900');
});

test('what a field holds is an echo to look for, even when nobody saw it being typed', () => {
  const page = openPage(
    '<label>Full name <input value="Meenakshi Raghunathan"></label><p>Hello Meenakshi</p><p>Total ₹1,299</p>',
  );
  expect(JSON.stringify(page.look())).not.toMatch(PRIVATE);
});

test('a price, a size and a coupon are not mistaken for what was typed', () => {
  const page = read(
    '<label>PIN code <input value="560038"></label><label>CVV <input name=cvv value="411"></label><label>Size <select name=size><option>Medium</select></label><label>Coupon code <input value="FEST20"></label><p>Medium kurta ₹411</p><p>FEST20 discount -₹50</p><p>Total ₹361</p>',
    { path: '/cart' },
  );
  expect(page.rows.map(({ label, amount }) => [label, amount])).toEqual([
    ['Medium kurta', 41100],
    ['FEST20 discount', 5000],
    ['Total', 36100],
  ]);
});

test.each([
  '<p>Deliver to: Asha Rao</p>',
  '<div><h3>Delivery address</h3><p>Asha Rao</p><p>12 MG Road, Asha Nagar</p><button>Change</button></div>',
  '<div><p>Name</p><p>Asha Rao</p></div>',
  '<p>Hi, Asha</p>',
  '<p>Hi Asha, your kurta is waiting for you</p>',
  '<title>Hi Asha, your bag</title>',
  '<button aria-label="Deliver to Asha Rao, 12 MG Road">Change</button>',
  '<div><h3>Delivery address</h3><h4>Asha Rao</h4><p>12 MG Road, Asha Nagar</p></div>',
  '<div><p>Delivery address</p><h3>Asha Rao</h3><p>12 MG Road</p></div>',
  '<div><h2>Select a delivery address</h2><label><input type=radio name=a> Asha Rao, 12 MG Road</label></div>',
  '<div><h2>Where should we deliver?</h2><p>Asha Rao</p><p>12 MG Road</p></div>',
  '<p>Bengaluru 560038</p>',
  '<p>PIN code: 560 038</p>',
  '<p>OTP sent to <b>+91 91234 56780</b></p>',
  '<p>Paid with asha@okbank</p>',
  '<p>Card **** **** **** 4321</p>',
])('on the page after the form, what announces a person hides them: %s', (html) => {
  const seen = JSON.stringify(read(`<h1>Payment</h1>${html}<p>Total ₹1,299</p>`, { path: '/checkout/payment' }));
  expect(seen).not.toMatch(/asha|mg road|91234|56780|4321|560 ?038/i);
  expect(seen).toContain('129900');
});

test('the part after an address, a button that changes it, and a price in lakhs are read as before', () => {
  const page = read(
    `<h1>Your order</h1><div><p>Delivery address</p><p>Asha Rao</p><h3>Your bag</h3><p>Silk saree ₹1,29,900</p></div>
     <div><button>Change address</button><p>Total</p><p>₹129900</p></div><p>Tax included Rs. 129900</p>`,
    { path: '/checkout' },
  );
  expect(JSON.stringify(page)).not.toMatch(/asha/i);
  expect(page.rows.map(({ label, amount }) => [label, amount / 100])).toEqual([
    ['Silk saree', 129900],
    ['Total', 129900],
    ['Tax included', 129900],
  ]);
});

test('an address that carries a name or a number loses it', () => {
  const page = openPage('<p>Total ₹1,299</p>', { path: '/orders/9876543210/meenakshi' });
  expect(page.look({ typed }).path).not.toMatch(PRIVATE);
});

test('a private value never survives, whatever stands around it', async () => {
  const page = openPage('<main></main>');
  const main = page.doc.querySelector('main') as HTMLElement;
  const words = fc.string({ maxLength: 12 });
  const joiner = fc.constantFrom('', ' ', '-', ' . ', '\u00a0');
  await fc.assert(
    fc.property(words, words, joiner, fc.integer({ min: 1, max: 9 }), (before, after, between, at) => {
      const digits = '9876543210';
      main.textContent = `${before} ${digits.slice(0, at)}${between}${digits.slice(at)} ${after}`;
      const seen = observation.parse(page.look({ typed: new Set([digits]) }));
      expect(JSON.stringify({ ...seen, viewport: 0 })).not.toMatch(/98765 ?43210/);
    }),
    { numRuns: 60 },
  );
});

const covers = (areas: readonly Rect[], element: Element | null): boolean => {
  const { left, top, right, bottom } = (element as Element).getBoundingClientRect();
  return areas.some(({ x, y, w, h }) => x < left && y < top && x + w > right && y + h > bottom);
};

test('every field, echo and closed frame is covered with a margin, and the bill is not', () => {
  const page = openPage(
    `<style>[data-who]::after{content:attr(data-who)} div{margin:20px} #tag::before{content:"new"}</style>
     <div><input id=a value="Meenakshi"></div><div><select id=b><option>Karnataka</select></div><div><textarea id=c></textarea></div>
     <div id=d contenteditable=true>x</div><div><input id=e type=file></div>
     <div><span id=f>+91 98765-43210</span></div><div><i id=g data-who="Meenakshi"></i></div>
     <div><svg id=h width=80 height=20><text y=15>Meenakshi</text></svg></div><div><canvas id=i width=40 height=20></canvas></div>
     <div><iframe id=j src="https://pay.example.com/x" width=100 height=40></iframe></div>
     <div><input id=k type=button value="Pay as Meenakshi"></div>
     <div><b id=total>Total ₹1,299</b></div><div><input id=tick type=checkbox checked></div><div><button id=pay>Pay</button></div><div id=tag data-x=1>.</div>`,
  );
  const areas = privateAreas(page.doc, typed);
  const covered = 'abcdefghijk'.split('').filter((id) => covers(areas, page.doc.getElementById(id)));
  expect(covered.join('')).toBe('abcdefghijk');
  for (const id of ['total', 'tick', 'pay', 'tag']) expect(covers(areas, page.doc.getElementById(id))).toBe(false);
});

test('an echo inside a frame of the same site is covered where it is on the screen', async () => {
  const page = openPage(
    '<div style="height:100px"></div><iframe style="border:10px solid;margin-left:50px" srcdoc="<body style=margin:0><p style=margin:0;height:20px;width:200px>Meenakshi</p>"></iframe>',
  );
  await framesReady(page);
  const [first] = privateAreas(page.doc, new Set(['Meenakshi']));
  expect(first).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });
  // The body margin of 8, the frame margin of 50 and its border of 10, less the margin of 4.
  expect(first?.x).toBe(64);
  expect(first?.y).toBe(114);
});

test('areas are cut to the screen, and with too many of them everything is covered', () => {
  const page = openPage(
    `<div style="position:absolute;top:5000px"><input></div><input style="position:absolute;left:-20px;top:0;width:100px">${'<i style="display:inline-block;width:20px">Asha</i> '.repeat(600)}`,
  );
  expect(privateAreas(page.doc, new Set())).toEqual([{ x: 0, y: 0, w: expect.any(Number), h: expect.any(Number) }]);
  const all = privateAreas(page.doc, new Set(['Asha']));
  expect(all).toEqual([{ x: 0, y: 0, w: page.doc.documentElement.clientWidth, h: 700 }]);
});

const field =
  '<input id=field value="Meenakshi" style="position:absolute;left:100px;top:100px;width:300px;height:40px">';
const sheet = (style: string, inside = '') =>
  `<div id=sheet style="position:fixed;left:300px;top:0;width:300px;height:400px;background:#fff;${style}">${inside}</div>`;
/** Where the field is under the sheet, and where it is not. */
const isCovered = (areas: readonly Rect[], x: number) =>
  areas.some((area) => area.x <= x && x < area.x + area.w && area.y <= 120 && 120 < area.y + area.h);

test('a field is covered up to the edge of a solid drawer that lies over it, and the drawer is left alone', () => {
  const areas = privateAreas(openPage(`${field}${sheet('z-index:5')}`).doc, typed);
  expect([90, 98, 200, 299].map((x) => isCovered(areas, x))).toEqual([false, true, true, true]);
  expect([300, 350, 399].map((x) => isCovered(areas, x))).toEqual([false, false, false]);
});

test('a drawer under a dimmed page still hides the field, and so does an echo of a name under a pop-up', () => {
  const dimmed = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9"></div>';
  expect(isCovered(privateAreas(openPage(`${field}${sheet('z-index:5')}${dimmed}`).doc, typed), 350)).toBe(false);
  const echo = '<p style="position:absolute;left:310px;top:110px;margin:0">Meenakshi</p>';
  expect(isCovered(privateAreas(openPage(`${echo}${sheet('z-index:5')}`).doc, typed), 320)).toBe(false);
  expect(isCovered(privateAreas(openPage(echo).doc, typed), 320)).toBe(true);
});

test.each([
  ['is see-through', 'background:rgba(255,255,255,.95)'],
  ['has no ground', 'background:none'],
  ['is a picture', 'background:url(data:,)'],
  ['is fading in', 'opacity:.9'],
  ['lets light through', 'filter:opacity(50%)'],
  ['is mixed with the page', 'mix-blend-mode:multiply'],
  ['is cut into a shape', 'clip-path:circle(50%)'],
  ['is masked', 'mask-image:linear-gradient(#000,transparent)'],
  ['is turned', 'transform:rotate(3deg)'],
  ['is turned in the new way', 'rotate:3deg'],
  ['is round', 'border-radius:50%'],
  ['paints only its words', 'background-clip:text'],
  ['lies below the field', 'z-index:-1'],
  ['is part of the page', 'position:relative;z-index:auto;margin-left:300px;left:0'],
  ['is masked by a picture', '-webkit-mask-box-image:linear-gradient(transparent,transparent)'],
])('a field stays covered under a sheet that %s', (_, style) => {
  expect(isCovered(privateAreas(openPage(`${field}${sheet(style)}`).doc, typed), 350)).toBe(true);
});

test('a field stays covered when it is in the sheet, and when it does not say where it lies', () => {
  const inside = sheet('z-index:5', field.replace('left:100px', 'left:10px'));
  expect(isCovered(privateAreas(openPage(inside).doc, typed), 350)).toBe(true);
  const below = field.replace('left:100px', 'left:10px;z-index:-1');
  expect(isCovered(privateAreas(openPage(sheet('z-index:5', below)).doc, typed), 350)).toBe(true);
  const silent = field.replace('left:100px', 'left:100px;z-index:9;pointer-events:none');
  expect(isCovered(privateAreas(openPage(`${silent}${sheet('z-index:5')}`).doc, typed), 350)).toBe(true);
});

test('typed words on a ground of their own, and a sheet of several lines, hide nothing', () => {
  const box = 'position:absolute;left:100px;top:100px;width:300px;height:40px';
  const own = `<div id=field contenteditable=true style="${box}"><span style="position:relative;z-index:1;background:#fff;display:block">Meenakshi</span></div>`;
  expect(isCovered(privateAreas(openPage(own).doc, typed), 200)).toBe(true);
  const lines = `<div style="position:absolute;left:100px;top:80px;width:300px;font:16px/40px serif"><span style="position:relative;z-index:5;background:#fff">${'words and '.repeat(20)}</span></div>`;
  expect(isCovered(privateAreas(openPage(`${field}${lines}`).doc, typed), 200)).toBe(true);
});

test('a field with a reflection covers the whole picture, because the reflection may be anywhere', () => {
  const mirrored = field.replace('style="', 'style="-webkit-box-reflect:below 40px;');
  const [area] = privateAreas(openPage(mirrored).doc, typed);
  expect(area).toMatchObject({ x: 0, y: 0, h: 700 });
});

test('a picture written into the page is no words to search', () => {
  const page = openPage(`<img alt="Kurta" width=40 height=40 src="data:image/svg+xml,${'x'.repeat(2_000_000)}">`);
  const started = performance.now();
  expect(privateAreas(page.doc, typed)).toEqual([]);
  expect(performance.now() - started).toBeLessThan(500);
});

test('words that a style sheet prints stay covered, because they may stand outside their box', () => {
  const printed =
    '<style>#p::after{content:attr(data-who);position:absolute;left:0;z-index:9;pointer-events:none}</style><p id=p data-who="Meenakshi" style="position:absolute;left:310px;top:110px;width:80px;height:20px;margin:0"></p>';
  expect(isCovered(privateAreas(openPage(`${printed}${sheet('z-index:5')}`).doc, typed), 350)).toBe(true);
});

test('the round corner of a sheet hides nothing', () => {
  const corner = sheet('z-index:5;top:110px;border-radius:20px');
  const areas = privateAreas(openPage(`${field}${corner}`).doc, typed);
  expect(isCovered(areas, 305)).toBe(true);
  expect(isCovered(areas, 350)).toBe(false);
});

test('after an address, the ways to pay are read again, and a saved address among choices is not', () => {
  const pay = (name: string) => `<label><input type=radio name=pay> ${name}</label>`;
  const page = read(
    `<h1>Payment</h1><div><p>Deliver to</p><p>Asha Rao</p><p>12 MG Road</p>
     <p>Choose how to pay</p>${['UPI', 'Credit or debit card', 'Cash on delivery'].map(pay).join('')}</div><p>Total ₹1,299</p>`,
  );
  expect(page.controls.map(({ text }) => text)).toEqual(['UPI', 'Credit or debit card', 'Cash on delivery']);
  expect(JSON.stringify(page)).not.toMatch(/asha|mg road/i);
  const saved = read(
    `<div><p>Deliver to</p>${['Asha Rao, 12 MG Road', 'Payal Rao, 9 Card Lane'].map(pay).join('')}</div>`,
  );
  expect(JSON.stringify(saved)).not.toMatch(/asha|payal|lane/i);
});

const picture = async (w: number, h: number): Promise<Blob> => {
  const canvas = new OffscreenCanvas(w, h);
  const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
  context.fillStyle = '#ff0000';
  context.fillRect(0, 0, w, h);
  return canvas.convertToBlob();
};
const pixels = async (webp: string) => {
  const bytes = Uint8Array.from(atob(webp), (character) => character.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }));
  const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext(
    '2d',
  ) as OffscreenCanvasRenderingContext2D;
  context.drawImage(bitmap, 0, 0);
  return (x: number, y: number) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3);
};

test('painted areas are flat, also on a screen with more pixels', async () => {
  const { webp, w, h } = await paintOut(await picture(400, 200), [{ x: 10, y: 20, w: 50, h: 30 }], 2);
  expect([w, h]).toEqual([400, 200]);
  const at = await pixels(webp);
  const isGrey = ([red = 0, green = 0, blue = 0]: number[]) =>
    Math.abs(red - green) < 30 && Math.abs(blue - green) < 40;
  for (const [x, y] of [
    [24, 44],
    [70, 70],
    [115, 95],
  ] as const)
    expect(isGrey(at(x, y))).toBe(true);
  for (const [x, y] of [
    [5, 5],
    [300, 100],
    [140, 70],
    [70, 120],
  ] as const)
    expect(isGrey(at(x, y))).toBe(false);
});

test('something that is not a picture is refused', async () => {
  await expect(paintOut(new Blob(['no']), [], 1)).rejects.toThrow();
});

test('the memory keeps the last form of each field, and a code typed one digit to a box', () => {
  const form = openPage(
    `<input id=name><input id=coupon><p>${'<input maxlength=1>'.repeat(4)}</p><div id=rich contenteditable>Lotus Lane</div>`,
  ).doc;
  const memory = createMemory(['kept before']);
  const name = form.getElementById('name') as HTMLInputElement;
  for (const value of ['As', 'Asha', '']) {
    name.value = value;
    memory.note(name);
  }
  memory.settle(name);
  const coupon = form.getElementById('coupon') as HTMLInputElement;
  coupon.value = 'FEST20';
  memory.settle(coupon);
  [...form.querySelectorAll<HTMLInputElement>('[maxlength]')].forEach((box, index) => {
    box.value = String(index + 1);
    memory.settle(box);
  });
  memory.note(form.getElementById('rich') as HTMLElement);
  expect([...memory.values()].sort()).toEqual(['1234', 'Asha', 'Lotus Lane', 'kept before']);
});

const [AREA, STREET] = ['Wakadnagar', 'Search for area, street or building'] as const;
test.each([
  ['a street', `<label>${STREET} <input type=search value="${AREA}"></label>`, false],
  ['a PIN code', `<input type=search placeholder="Search by PIN code" value="${AREA}">`, false],
  ['a location', `<input type=search placeholder="Search your location" value="${AREA}">`, false],
  ['an earlier order', `<input type=search placeholder="Search by mobile number" value="${AREA}">`, false],
  ['a mobile', `<input type=search placeholder="Search for mobiles, laptops" value="${AREA}">`, true],
  ['a present', `<input type=search placeholder="Search for birthday gifts" value="${AREA}">`, true],
  ['a kurta', `<input type=search placeholder="Search for kurtas and more" value="${AREA}">`, true],
  ['a product by its name', `<input type=search placeholder="Search by product name" value="${AREA}">`, true],
])('a search for %s is about the shopper only when it asks for a place or a person', (_, field, stays) => {
  const seen = JSON.stringify(read(`${field}<button>Two days to ${AREA}</button><p>Total ₹1,299</p>`));
  expect(seen.includes(AREA)).toBe(stays);
});

test('a list that nothing was chosen from hides no words, and one with an address does', () => {
  const list = (option: string) =>
    `<label>Deliver to <select>${option}<option>Office</option></select></label><button>Select Wakadnagar</button>`;
  expect(JSON.stringify(read(list('<option value="">Select an address</option>')).controls)).toContain('Select');
  expect(JSON.stringify(read(list('<option value="7">Wakadnagar, Pune</option>')).controls)).toContain('Select •••');
});
