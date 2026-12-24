// A name typed on one page must be known again on the next, though only digests of it travel there.
import type { Rect } from '@straight-audit/core';
import { expect, test } from 'vitest';
import { privateAreas, type TypedValues } from '../src/index.ts';
import { createMemory } from '../src/privacy/memory.ts';
import { sipHasher } from '../src/privacy/sip-hash.ts';
import { openPage } from './open-page.ts';

const KEY = '000102030405060708090a0b0c0d0e0f';

/** Stands for the extension: it keeps digests from page to page and nothing else. */
const createHost = (key = KEY) => {
  const kept = { typed: [] as readonly string[], shown: [] as readonly string[] };
  const digests = new Set<string>();
  const learn = (source: 'typed' | 'shown', found: readonly string[]) => {
    kept[source] = found;
    digests.clear();
    for (const digest of [...kept.typed, ...kept.shown]) digests.add(digest);
  };
  const typed: TypedValues = Object.assign(new Set<string>(), { carried: { key, digests, learn } });
  return { typed, digests };
};

/** Fills a form in as a shopper would, on a page that is gone afterwards. */
const typeIn = (host: ReturnType<typeof createHost>, values: Readonly<Record<string, string>>) => {
  const form = openPage(
    Object.keys(values)
      .map((label, index) => `<label>${label} <input id=f${index}></label>`)
      .join(''),
  ).doc;
  const memory = createMemory(host.typed);
  Object.values(values).forEach((value, index) => {
    const field = form.getElementById(`f${index}`) as HTMLInputElement;
    for (const length of [2, 4, value.length]) {
      field.value = value.slice(0, length);
      memory.note(field);
    }
    memory.settle(field);
  });
};

const GUEST = {
  'Full name': 'Meenakshi Raghunathan',
  Phone: '98765 43210',
  Address: '42 Lotus Lane, Indiranagar, Bengaluru',
  'PIN code': '560038',
  Email: 'meena.raghu@example.com',
};
const PRIVATE = /meena|raghu|98765|43210|lotus|indiranagar|bengaluru|560038/i;

test('the hash gives the answers its authors published', () => {
  const hash = sipHasher(KEY);
  const count = (length: number) => Uint8Array.from({ length }, (_, index) => index);
  expect([0, 1, 7, 8, 15].map((length) => hash(count(length)))).toEqual([
    '726fdb47dd0e0e31',
    '74f839c593dc67fd',
    'ab0200f58b01d137',
    '93f5f5799a932462',
    'a129ca6149be45e5',
  ]);
});

test('only digests travel, and another key gives other ones', () => {
  const [one, other] = [createHost(), createHost(KEY.replace('00', 'ff'))];
  typeIn(one, GUEST);
  typeIn(other, GUEST);
  expect([...one.digests].every((digest) => /^[\da-f]{16}$/.test(digest))).toBe(true);
  expect(one.digests.size).toBeGreaterThan(8);
  expect([...one.digests].filter((digest) => other.digests.has(digest))).toEqual([]);
});

test.each([
  ['a bare name', '<p>Meenakshi Raghunathan</p>'],
  ['a first name in a sentence', '<p>Almost there, Meenakshi!</p>'],
  ['a name in capitals', '<h2>MEENAKSHI</h2>'],
  ['a name split for its first letter', '<p><b>M</b>eenakshi</p>'],
  ['a street alone', '<p>Lotus Lane</p>'],
  ['a town in a list', '<ul><li>Indiranagar<li>Bengaluru 560038</ul>'],
  ['the first part of an email address', '<p>meena.raghu</p>'],
  ['a name in the title', '<title>Meenakshi, pay now</title>'],
  ['a name in a description', '<button aria-label="Edit Meenakshi"></button>'],
])('on the next page %s is hidden', (_, html) => {
  const host = createHost();
  typeIn(host, GUEST);
  const page = openPage(`${html}<p>Delivery ₹49</p><p>Total ₹1,299</p>`, { path: '/payment/meenakshi' });
  const seen = page.look({ typed: host.typed });
  expect(JSON.stringify(seen)).not.toMatch(PRIVATE);
  expect(seen.rows.map(({ label, amount }) => [label, amount])).toEqual([
    ['Delivery', 4900],
    ['Total', 129900],
  ]);
});

test('on the next page a picture has it covered, and the bill is left to see', () => {
  const host = createHost();
  typeIn(host, GUEST);
  const { doc } = openPage(
    '<p><span id=who>Meenakshi</span></p><p><i id=by data-who="Meenakshi"></i></p><p><b id=total>Total ₹1,299</b></p><style>#by::after{content:attr(data-who)}</style>',
  );
  const areas = privateAreas(doc, host.typed);
  const covers = (id: string) => {
    const { left, top, right, bottom } = (doc.getElementById(id) as Element).getBoundingClientRect();
    return areas.some(({ x, y, w, h }: Rect) => x < left && y < top && x + w > right && y + h > bottom);
  };
  expect(['who', 'by', 'total'].map(covers)).toEqual([true, true, false]);
});

test('ordinary words of an address and of a bill stay, and so does a price with the digits of a code', () => {
  const host = createHost();
  typeIn(host, { Address: '7 Gift House, Main Road, Total Nagar', 'Security code': '411' });
  const page = openPage('<p>Gift wrap ₹411</p><p>House of cotton, Main Road</p><p>Total ₹411</p>');
  expect(page.look({ typed: host.typed }).rows.map(({ label, amount }) => [label, amount])).toEqual([
    ['Gift wrap', 41100],
    ['Total', 41100],
  ]);
});

test('a word that was only on the way to another one is forgotten', () => {
  const host = createHost();
  typeIn(host, { 'Full name': 'Cartwright' });
  const page = openPage('<p>Cart total ₹411</p><p>Cartwright</p>');
  const seen = JSON.stringify(page.look({ typed: host.typed }));
  expect(seen).toContain('Cart total');
  expect(seen).not.toContain('Cartwright');
});

test('what the shop filled in by itself travels too', () => {
  const host = createHost();
  openPage('<label>Full name <input value="Meenakshi"></label><label>Coupon <input value="FEST20"></label>').look({
    typed: host.typed,
  });
  const seen = JSON.stringify(
    openPage('<h1>Meenakshi</h1><p>FEST20 -₹50</p><p>Total ₹361</p>').look({ typed: host.typed }),
  );
  expect(seen).not.toContain('Meenakshi');
  expect(seen).toContain('FEST20');
});
