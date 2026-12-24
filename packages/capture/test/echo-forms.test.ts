// The same name or number can be written in more than one way. Whichever way the page shows it, it is the
// shopper's.
import { expect, test } from 'vitest';
import { privateAreas } from '../src/index.ts';
import { digestsOf } from '../src/privacy/carried.ts';
import { createMemory } from '../src/privacy/memory.ts';
import { openPage } from './open-page.ts';

/** A letter with a dot below, as one character and as two. */
const [ONE, TWO] = ['राठौ\u095c', 'राठौ\u0921\u093c'] as const;

const FORMS: readonly (readonly [string, string, string, RegExp])[] = [
  ['a phone number in Devanagari digits', '9876543210', 'फ़ोन ९८७६५ ४३२१०', /९८७|४३२/],
  ['a PIN code typed in Devanagari digits', '४११००१', 'Pune 411001', /411001/],
  ['a phone number in Tamil digits', '9876543210', 'தொலைபேசி ௯௮௭௬௫௪௩௨௧௦', /௯௮௭/],
  ['a phone number in wide digits', '9876543210', 'Tel ９８７６５４３２１０', /９８７/],
  ['a name with a dotted letter written as two', ONE, `पार्सल ${TWO}`, /राठौ/],
  ['a name with a dotted letter written as one', TWO, `पार्सल ${ONE}`, /राठौ/],
  ['a name with an accent written as two', 'Ren\u00e9e Dsouza', 'Parcel for Rene\u0301e', /Rene/],
  ['a name with letters that are drawn as one', 'Asha Griffin', 'Parcel for Gri\ufb03n', /Gri/],
];

test.each(FORMS)('%s is masked and covered', (_, value, shown, left) => {
  const page = openPage(`<button>${shown}</button><p>Total ₹1,299</p>`);
  const typed = new Set([value]);
  const seen = JSON.stringify(page.look({ typed }));
  expect(seen).not.toMatch(left);
  expect(seen).toContain('129900');
  expect(privateAreas(page.doc, typed)).toHaveLength(1);
});

test.each(FORMS)('%s is known again on the next page', (_, value, shown, left) => {
  const digests = new Set<string>();
  const learn = (_: string, found: readonly string[]) => {
    for (const one of found) digests.add(one);
  };
  const carried = { key: '000102030405060708090a0b0c0d0e0f', digests, learn };
  learn('typed', digestsOf([value], carried));
  const { values } = createMemory(Object.assign([], { carried }));
  const seen = JSON.stringify(openPage(`<button>${shown}</button><p>Total ₹1,299</p>`).look({ typed: values() }));
  expect(seen).not.toMatch(left);
});

test('a phone number nobody typed here is hidden in Indian digits too', () => {
  const page = openPage('<button>कॉल +९१ ९८७६५ ४३२१०</button><p>Total ₹1,299</p>');
  expect(JSON.stringify(page.look())).not.toMatch(/९८७/);
});

test('only the word itself is covered when one character stands for several', () => {
  const { rows } = openPage('<p>Gri\ufb03n wrap ₹49</p><p>Total ₹1,299</p>').look({ typed: new Set(['Griffin']) });
  expect(rows[0]).toMatchObject({ label: '••• wrap', amount: 4900 });
});

test.each([
  ['a name', '/after/Zebra%20Quilt', 'Zebra Quilt', '/after/•••'],
  ['a name in Hindi', `/thanks/${encodeURIComponent('आशा राव')}`, 'आशा राव', '/thanks/•••'],
  ['a name after the hash', '/#/thanks/Zebra%20Quilt', 'Zebra Quilt', '/#/thanks/•••'],
  ['a name encoded twice', '/after/Zebra%2520Quilt', 'Zebra Quilt', '/after/•••'],
  ['an address for mail nobody typed here', '/u/zebra.quilt%40example.com', 'Somebody else', '•••'],
  ['nothing private, which stays as it is', '/kurta%20sets/50%25-off', 'Zebra Quilt', '/kurta%20sets/50%25-off'],
  ['a broken code', '/after/100%/Zebra%20Quilt', 'Zebra Quilt', '/after/100%/•••'],
])('a path with %s is masked as a person reads it', (_, path, value, kept) => {
  expect(openPage('<p>Total ₹1,299</p>', { path }).look({ typed: new Set([value]) }).path).toBe(kept);
});

test('a script that is named after the address says nothing either', () => {
  const page = openPage(
    '<p id=total></p><script>document.getElementById("total").textContent = "Platform fee ₹29"</script>',
    { path: '/after/Zebra%20Quilt' },
  );
  const seen = JSON.stringify(page.look({ typed: new Set(['Zebra Quilt']) }));
  expect(seen).toContain('Platform fee');
  expect(seen).not.toMatch(/zebra|quilt/i);
});
