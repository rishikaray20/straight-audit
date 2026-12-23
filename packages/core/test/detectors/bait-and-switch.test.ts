import { describe, expect, test } from 'vitest';
import type { CartItem, Journey } from '../../src/index.ts';
import { PAGE, rupees } from '../fixtures/index.ts';
import { action, bagLine, journeyOf, KURTA, look, notice, offer, purchaseWith, told, total } from './helpers.ts';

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
    expect(findings[0]?.measures.map(({ from }) => from)).toEqual([['o1'], ['o2.i1']]);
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
