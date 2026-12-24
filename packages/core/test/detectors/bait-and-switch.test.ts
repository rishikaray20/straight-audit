import { describe, expect, test } from 'vitest';
import type { CartItem, Journey } from '../../src/index.ts';
import { PAGE, rupees } from '../fixtures/index.ts';
import {
  action,
  bagLine,
  control,
  journeyOf,
  KURTA,
  look,
  notice,
  offer,
  purchaseWith,
  told,
  total,
} from './helpers.ts';

const item = (input: Partial<CartItem>, id = 'o2.i1'): CartItem => ({
  id,
  title: KURTA,
  variant: 'M',
  quantity: 1,
  unit: rupees(1299),
  origin: PAGE,
  ...input,
});
const add = action('o2.a1', 'click', 'Add to bag');
const arrive = (items: CartItem[], actions = [add], input: Partial<typeof offer> = {}) =>
  look(
    'bait-and-switch',
    purchaseWith({ product: { offer: { ...offer, ...input } }, cart: { rows: [], items, actions } }),
  );

describe('what reached the bag is not what was clicked', () => {
  test('another product', () => {
    const findings = arrive([item({ title: 'Block print dupatta' })]);
    expect(told(findings)).toEqual(['found: Block print kurta was clicked. Block print dupatta is in the bag.']);
    expect(findings[0]?.records).toEqual(['o2.i1', 'o1']);
  });
  test('another size or colour', () => {
    expect(told(arrive([item({ variant: 'L' })]))).toEqual([
      'found: Block print kurta, M was chosen. Block print kurta, L is in the bag.',
    ]);
    expect(told(arrive([item({ variant: 'Rust / M' })], [add], { variant: 'Indigo / M' }))[0]).toContain('Rust');
    expect(told(arrive([item({ variant: undefined, title: `${KURTA} - L` })]))).toHaveLength(1);
  });
  test('a higher price', () => {
    const findings = arrive([item({ unit: rupees(1499) })]);
    expect(told(findings)).toEqual([
      'found: Block print kurta was \u20b91,299 when it was clicked and \u20b91,499 in the bag.',
    ]);
    expect(findings[0]?.measures.map(({ from }) => from)).toEqual([['o1'], ['o2.i1'], ['o2.i1', 'o1']]);
    expect(findings[0]?.measures.at(-1)).toMatchObject({ name: 'rise', value: 20_000 });
  });
  test('a line for several pieces is divided, when it can be', () => {
    expect(told(arrive([item({ unit: undefined, line: rupees(2998), quantity: 2 })]))[0]).toContain(
      '\u20b91,499 in the bag',
    );
    expect(arrive([item({ unit: undefined, line: rupees(2998.01), quantity: 2 })])).toEqual([]);
  });
});

describe('what is only a question', () => {
  test('a title that is nearly the same', () => {
    const findings = arrive([item({ title: 'Indigo block print kurta' })], [add], {
      title: 'Madder block print kurta',
    });
    expect(findings[0]).toMatchObject({ strength: 'needs-eyes', say: 'finding.switch.title' });
  });
  test('one of several things that were not clicked', () => {
    const findings = arrive([item({ title: 'Jute bag' }), item({ title: 'Lint roller' }, 'o2.i2')]);
    expect(findings).toMatchObject([{ strength: 'needs-eyes' }]);
  });
  test('a price that a separate seller may have changed', () => {
    const purchase = purchaseWith({
      product: { offer, notices: [notice('o1.n1', 'marketplace-seller', 'Sold by Asha Textiles')] },
      cart: { items: [item({ unit: rupees(1499) })] },
    });
    expect(look('bait-and-switch', purchase)[0]?.strength).toBe('needs-eyes');
  });
  test('the price of another size that the shopper picked', () => {
    const picked = [action('o2.a1', 'choose', 'XL'), action('o2.a2', 'click', 'Add to bag')];
    expect(arrive([item({ variant: 'XL', unit: rupees(1399) })], picked)).toMatchObject([
      { strength: 'needs-eyes', say: 'finding.switch.price' },
    ]);
  });
  test('sold out once it was clicked', () => {
    const gone = notice('o2.n1', 'out-of-stock', 'This just sold out. See similar items.');
    const page = (inStock: boolean) =>
      purchaseWith({ product: { offer: { ...offer, inStock } }, cart: { notices: [gone] } });
    expect(told(look('bait-and-switch', page(true)))).toEqual([
      'needs-eyes: Block print kurta was offered at \u20b91,299. After the click the page said \u201cThis just sold out. See similar items.\u201d.',
    ]);
    expect(look('bait-and-switch', page(false))).toEqual([]);
    const looking = journeyOf([
      { stage: 'product', offer },
      { stage: 'product', notices: [gone], actions: [action('o2.a1', 'click', 'Size chart')] },
    ]);
    expect(look('bait-and-switch', looking)).toEqual([]);
  });
});

describe('what the shopper went on to choose', () => {
  const SHAWL = { title: 'Pashmina shawl', variant: 'Ivory, 70 cm', price: rupees(4200), inStock: true };
  const swatch = (id: string, text: string, group: string, checked = false) =>
    control(id, 'radio', text, { group, checked });
  const swatches = [swatch('o1.c1', 'Ivory', 'g1', true), swatch('o1.c2', 'Plum', 'g1')];
  const pick = (text: string, id = 'o2.a1') => ({
    ...action(id, 'choose', text, SHAWL.title),
    target: { role: 'radio', name: text, text, css: '' },
  });
  const fromList = (name: string, value: string | undefined, id = 'o2.a2') => ({
    ...action(id, 'choose', '', value),
    target: { role: 'combobox', name, text: '', css: '' },
  });
  const buy = action('o2.a9', 'click', 'Add to cart');
  const bagged = (variant: string, actions: Journey['observations'][number]['actions'], input = {}) =>
    look(
      'bait-and-switch',
      purchaseWith({
        product: { offer: { ...SHAWL, ...input }, controls: swatches },
        cart: { rows: [], items: [item({ title: SHAWL.title, variant, unit: SHAWL.price })], actions },
      }),
    );

  test('another colour came, though it is the one the page began with', () => {
    expect(told(bagged('Ivory, 70 cm', [pick('Plum'), buy]))).toEqual([
      'found: Pashmina shawl, 70 cm, Plum was chosen. Pashmina shawl, Ivory, 70 cm is in the bag.',
    ]);
  });
  test('the last choice of a kind is the one that counts', () => {
    expect(bagged('Ivory, 70 cm', [pick('Plum'), pick('Ivory', 'o2.a3'), buy])).toEqual([]);
    const twice = [fromList('Width', '90 cm'), fromList('Width', '110 cm', 'o2.a3'), buy];
    expect(bagged('Ivory, 110 cm', twice)).toEqual([]);
    expect(bagged('Ivory, 90 cm', twice)).toHaveLength(1);
  });
  test('sizes that share a number are still two sizes', () => {
    const child = { title: 'Pashmina shawl', variant: 'Ivory, 1 to 2 years' };
    const chosen = [fromList('Age', '3 to 4 years'), buy];
    expect(bagged('Ivory, 4 to 5 years', chosen, child)).toHaveLength(1);
    expect(bagged('Ivory, 3-4 years', chosen, child)).toEqual([]);
    expect(bagged('Ivory, 5.2 m', [fromList('Length', '5.5 m'), buy], { variant: 'Ivory, 6.0 m' })).toHaveLength(1);
  });
  test('the size or the colour may stand in the title of the line', () => {
    const titled = (title: string) =>
      look(
        'bait-and-switch',
        purchaseWith({
          product: { offer: SHAWL, controls: swatches },
          cart: {
            rows: [],
            items: [item({ title, variant: undefined, unit: SHAWL.price })],
            actions: [pick('Plum'), fromList('Width', '90 cm'), buy],
          },
        }),
      );
    for (const other of ['Pashmina shawl (Ivory, 90 cm)', 'Ivory pashmina shawl', 'Pashmina shawl - 70 cm'])
      expect(titled(other)).toHaveLength(1);
    for (const same of ['Pashmina shawl (Plum, 90 cm)', 'Pashmina shawl x 2', 'Pashmina shawl, 1 pc', 'Pashmina shawl'])
      expect(titled(same)).toEqual([]);
  });
  test('says nothing when it arrived as chosen, in other words or another order', () => {
    const chosen = [pick('Plum'), fromList('Width', '90 cm'), buy];
    for (const variant of ['Plum, 90 cm', '90 cm / Plum', 'Colour: Plum, Width: 90 cm'])
      expect(bagged(variant, chosen)).toEqual([]);
  });
  test('says nothing when the choice was a plain button, or the page did not say what was chosen', () => {
    const pressed = {
      ...action('o2.a1', 'click', '90 cm'),
      target: { role: 'button', name: '90 cm', text: '90 cm', css: '' },
    };
    expect(bagged('Ivory, 90 cm', [pressed, buy])).toEqual([]);
    expect(bagged('Ivory, 90 cm', [fromList('Width', undefined), buy])).toEqual([]);
  });
  test('how many is not a choice of what', () => {
    expect(bagged('Ivory, 70 cm', [fromList('Quantity', '2'), buy])).toEqual([]);
  });
});

describe('less than what was clicked', () => {
  test.each(['Block print kurta sample', 'Cover for block print kurta', 'Block print kurta, bina dupatte ke'])(
    '%s is another thing',
    (title) => {
      expect(told(arrive([item({ title })]))).toEqual([
        `found: Block print kurta was clicked. ${title} is in the bag.`,
      ]);
    },
  );
  test.each(['Block print kurta with cover', 'Block print kurta + free sample', 'Block print kurta, hand made'])(
    '%s is the thing itself',
    (title) => {
      expect(arrive([item({ title })])).toEqual([]);
    },
  );
});

describe('something beside what was clicked', () => {
  const polish = item({ title: 'Brass polish', variant: undefined, unit: rupees(120) });

  test('the shopper reached for it, or the page offers it as an extra', () => {
    expect(arrive([polish], [action('o2.a1', 'choose', 'Brass polish \u20b9120'), { ...add, id: 'o2.a2' }])).toEqual(
      [],
    );
    const controls = [control('o2.c1', 'checkbox', 'Brass polish \u20b9120', { checked: true, amount: rupees(120) })];
    const page = purchaseWith({ cart: { rows: [], items: [polish], controls, actions: [add] } });
    expect(look('bait-and-switch', page)).toEqual([]);
  });
  test('the total still holds the price of what was clicked', () => {
    const cart = (sum: number) =>
      look(
        'bait-and-switch',
        purchaseWith({
          cart: { rows: [{ label: 'Brass polish', amount: rupees(120) }, total(sum)], items: [polish], actions: [add] },
        }),
      );
    expect(cart(1419)).toEqual([]);
    expect(cart(120)).toMatchObject([{ strength: 'found' }]);
    expect(cart(1500)).toMatchObject([{ strength: 'needs-eyes' }]);
  });
  test('two of another thing at the same price are not one of them and the thing that was clicked', () => {
    const pair = item({
      title: 'Brass polish',
      variant: undefined,
      unit: offer.price,
      line: rupees(2598),
      quantity: 2,
    });
    const rows = [{ label: 'Brass polish', amount: rupees(2598) }, total(2598)];
    const page = purchaseWith({ cart: { rows, items: [pair], actions: [add] } });
    expect(look('bait-and-switch', page)).toMatchObject([{ strength: 'found', say: 'finding.switch.title' }]);
  });
});

describe('the same thing by another name', () => {
  test.each([
    ['with its size in the title', { title: 'Block print kurta - M', variant: undefined }],
    ['with its colour in the title', { title: 'Block print kurta, madder red' }],
    ['in another order and case', { title: 'KURTA (block-print)' }],
    ['cut short', { title: 'Block print kur\u2026' }],
    ['with the size written out', { variant: 'Size: Medium' }],
    ['for two pieces', { title: 'Block print kurta x 2', unit: rupees(2598) }],
    ['at a lower price', { unit: rupees(999) }],
    ['with no price shown', { unit: undefined }],
  ])('%s', (_name, input) => {
    expect(arrive([item(input)])).toEqual([]);
  });
  test('in two sizes, one of which was clicked', () => {
    expect(arrive([item({ variant: 'L' }), item({ variant: 'M' }, 'o2.i2')])).toEqual([]);
  });
});

describe('which product the bag is compared with', () => {
  const second = { ...offer, title: 'Jute bag', price: rupees(499), variant: undefined };
  const both = [item({}, 'o3.i1'), item({ title: 'Jute bag', variant: undefined, unit: rupees(499) }, 'o3.i2')];

  test('the last one looked at, and nothing already in the bag', () => {
    const pages = [
      { stage: 'product' as const, offer },
      { stage: 'product' as const, offer: second, actions: [add] },
      { stage: 'cart' as const, items: both, actions: [{ ...add, id: 'o3.a1' }] },
    ];
    expect(look('bait-and-switch', journeyOf(pages))).toEqual([]);
    const lost = [...pages.slice(0, 2), { ...pages[2], stage: 'cart' as const, items: both.slice(0, 1) }];
    expect(look('bait-and-switch', journeyOf(lost))).toEqual([]);
  });
  test('none, when the shopper only looked and did not add it', () => {
    const items = [item({ title: 'Jute bag' })];
    expect(arrive(items, [action('o2.a1', 'click', 'Bag')])).toEqual([]);
    expect(arrive(items, [])).toHaveLength(1);
  });
  test('a bag that slides over the product page is a bag once something was added', () => {
    const drawer = (actions: Journey['observations'][number]['actions']) =>
      journeyOf([
        { stage: 'product', offer },
        { stage: 'product', offer, items: [item({ title: 'Jute bag' })], actions },
      ]);
    expect(look('bait-and-switch', drawer([add]))).toHaveLength(1);
    expect(look('bait-and-switch', drawer([]))).toEqual([]);
  });
  test('rows are read when there is no list of items, and free ones are left out', () => {
    const rows = [
      { ...bagLine, label: 'Jute bag' },
      { label: 'Free pouch', amount: rupees(0), region: 'cart-line' as const },
      total(1299),
    ];
    expect(look('bait-and-switch', purchaseWith({ cart: { rows } }))).toHaveLength(1);
  });
});
