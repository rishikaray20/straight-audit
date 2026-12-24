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
  '<p>OTP sent to <b>+91 91234 56780</b></p>',
  '<p>Paid with asha@okbank</p>',
  '<p>Card **** **** **** 4321</p>',
])('on the page after the form, what announces a person hides them: %s', (html) => {
  const seen = JSON.stringify(read(`<h1>Payment</h1>${html}<p>Total ₹1,299</p>`, { path: '/checkout/payment' }));
  expect(seen).not.toMatch(/asha|mg road|91234|56780|4321/i);
  expect(seen).toContain('129900');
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
