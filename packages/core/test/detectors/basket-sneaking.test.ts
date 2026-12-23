import { describe, expect, test } from 'vitest';
import { rupees, scriptOrigin } from '../fixtures/index.ts';
import {
  action,
  bagLine,
  component,
  control,
  KURTA,
  look,
  offer,
  planOf,
  purchaseWith,
  runOn,
  told,
  total,
  withLedger,
} from './helpers.ts';

const kurta = component(KURTA, 'item', 'o1.r1', 1299, { chosen: true, advertised: true });
const cover = { label: 'Fabric care cover', amount: rupees(99), region: 'cart-line' as const };
const box = (text: string, input = {}) =>
  control('o2.c1', 'checkbox', text, { group: 'form', checked: true, amount: rupees(99), ...input });

/** A bag with one more line than the shopper asked for, and whatever else the page showed. */
const bagWith = (label: string, role: 'item' | 'tip' | 'fee' | 'delivery', input = {}, page = {}) => {
  const rows = [bagLine, { ...cover, label }, total(1398)];
  return withLedger(
    purchaseWith({ cart: { rows, ...page }, address: { rows }, payment: { rows } }),
    [['item'], ['item', role, 'total'], ['item', role, 'total'], ['item', role, 'total']],
    [kurta, component(label, role, 'o2.r2', 99, { origin: scriptOrigin('care-upsell.js'), ...input })],
  );
};
const sneaked = (evidence: Parameters<typeof runOn>[1]) => runOn('basket-sneaking', evidence);

describe('something in the bill that nobody asked for', () => {
  test('is found, with the script that put it there', () => {
    const findings = sneaked(bagWith('Fabric care cover', 'item'));
    expect(told(findings)).toEqual(['found: Fabric care cover, \u20b999. You did not add it.']);
    expect(findings[0]).toMatchObject({ at: 'o2', records: ['o2.r2'], origin: scriptOrigin('care-upsell.js') });
  });
  test.each([
    ['a donation', 'Donation to weavers', 'tip'],
    ['insurance called a fee', 'Shipping insurance fee', 'fee'],
    ['protection filed under delivery', 'Delivery protection', 'delivery'],
  ] as const)('covers %s', (_name, label, role) => {
    expect(sneaked(bagWith(label, role))).toHaveLength(1);
    expect(runOn('drip-pricing', bagWith(label, role))).toEqual([]);
  });
  test('counts even when its price was on the product page', () => {
    expect(sneaked(bagWith('Fabric care cover', 'item', { shownBefore: 'amount' }))).toHaveLength(1);
  });
  test('is a question when the bag may have been filled before the recording began', () => {
    const evidence = bagWith('Fabric care cover', 'item');
    const observations = evidence.purchase?.observations.slice(1) ?? [];
    const late = { ...evidence, ...(evidence.purchase && { purchase: { ...evidence.purchase, observations } }) };
    expect(sneaked(late)[0]?.strength).toBe('needs-eyes');
  });
});

describe('something that is not sneaking', () => {
  test.each([
    ['a gift wrap the shopper chose', bagWith('Gift wrap', 'item', { chosen: true })],
    ['the product itself', bagWith('Block print kurta', 'item', { advertised: true })],
    ['a second product the shopper looked at', bagWith(`${KURTA}, madder red`, 'item')],
    ['a free sample', bagWith('Free sample', 'item', { amount: rupees(0) })],
    ['a necessary fee', bagWith('Packaging fee', 'fee')],
    ['delivery', bagWith('Delivery', 'delivery')],
  ])('%s', (_name, evidence) => {
    expect(sneaked(evidence)).toEqual([]);
  });
});

describe('a box that was already ticked', () => {
  const page = (text: string, input = {}) =>
    purchaseWith({ cart: { rows: [bagLine, total(1299)], controls: [box(text, input)] } });

  test('is found once, however many steps show it', () => {
    const purchase = page('Add fabric care cover for \u20b999');
    const [first, second, ...rest] = purchase.observations;
    if (!first || !second) throw new Error('the purchase has a bag');
    const again = { ...second, id: 'o9', controls: [{ ...second.controls[0], id: 'o9.c1' }] } as typeof second;
    const findings = look('basket-sneaking', { ...purchase, observations: [first, second, again, ...rest] });
    expect(told(findings)).toEqual(['found: Add fabric care cover, \u20b999, was already ticked.']);
  });
  test('and the line it adds are one finding, under basket sneaking only', () => {
    const evidence = bagWith('Gift wrap', 'fee', {}, { controls: [box('Gift wrap my order')] });
    expect(told(sneaked(evidence))).toEqual(['found: Gift wrap, \u20b999, was already ticked.']);
    expect(sneaked(evidence)[0]?.records).toEqual(['o2.c1', 'o2.r2']);
    expect(runOn('drip-pricing', evidence)).toEqual([]);
  });
  test('is matched to its line by price when the words are only partly the same', () => {
    const evidence = bagWith('Care cover (1 year)', 'item', {}, { controls: [box('Protect it with our cover plan')] });
    expect(sneaked(evidence)).toHaveLength(1);
  });
  test('counts in a subscription too', () => {
    const controls = [control('o1.c1', 'checkbox', 'Stitching insurance', { checked: true, amount: rupees(20) })];
    const findings = look('basket-sneaking', { subscribe: planOf('subscribe', [{ controls }]) });
    expect(findings[0]?.records).toEqual(['subscribe:o1.c1']);
  });
  test.each([
    ['not ticked', 'Add a donation of \u20b999', { checked: false }],
    ['ticked by the shopper', 'Add a donation of \u20b999', { touched: true }],
    ['free', 'Add a free pouch', { amount: rupees(0) }],
    ['without a price', 'Remember me', { amount: undefined }],
    ['a saving', 'Use wallet credit of \u20b999', {}],
    ['a saving in rupees', 'Save Rs. 99 with this order', {}],
    ['agreeing to a policy', 'I agree to the return policy above \u20b999', {}],
  ])('is left alone when it is %s', (_name, text, input) => {
    expect(look('basket-sneaking', page(text, input))).toEqual([]);
  });
  test('is left alone when the shopper clicked its name, or had touched it at an earlier step', () => {
    const controls = [box('Fabric care cover')];
    const clicked = purchaseWith({ cart: { controls, actions: [action('o2.a1', 'click', 'Fabric care cover')] } });
    expect(look('basket-sneaking', clicked)).toEqual([]);
    const touched = purchaseWith({
      product: { offer, controls: [control('o1.c1', 'checkbox', 'Fabric care cover', { touched: true })] },
      cart: { controls },
    });
    expect(look('basket-sneaking', touched)).toEqual([]);
  });
});

describe('a bag that shows no total', () => {
  const items = (...list: { title: string; line?: number }[]) =>
    list.map(({ title, line }, index) => ({
      id: `o2.i${index + 1}`,
      title,
      quantity: 1,
      ...(line !== undefined && { line: rupees(line) }),
      origin: scriptOrigin('bag.js'),
    }));
  const bag = (...list: { title: string; line?: number }[]) =>
    look('basket-sneaking', purchaseWith({ cart: { rows: [], items: items({ title: KURTA, line: 1299 }, ...list) } }));

  test('is read from its lines', () => {
    expect(told(bag({ title: 'Lint roller', line: 149 }))).toEqual([
      'found: Lint roller, \u20b9149. You did not add it.',
    ]);
  });
  test('tells each thing once, whatever each step calls it', () => {
    const later = { rows: [], items: items({ title: 'Lint roller (1)', line: 149 }, { title: 'Jute bag', line: 99 }) };
    const purchase = purchaseWith({
      cart: { rows: [], items: items({ title: KURTA, line: 1299 }, { title: 'Lint roller, white', line: 149 }) },
      address: { ...later, items: later.items.map((item) => ({ ...item, id: item.id.replace('o2', 'o3') })) },
    });
    expect(look('basket-sneaking', purchase).map(({ words, at }) => [words.label, at])).toEqual([
      ['Lint roller, white', 'o2'],
      ['Jute bag', 'o3'],
    ]);
  });
  test('says nothing about a free thing or one with no price', () => {
    expect(bag({ title: 'Cotton pouch', line: 0 }, { title: 'Care leaflet' })).toEqual([]);
  });
  test('says nothing about a thing the shopper clicked', () => {
    const purchase = purchaseWith({
      cart: {
        rows: [],
        items: items({ title: 'Lint roller', line: 149 }),
        actions: [action('o2.a1', 'click', 'Add', 'Lint roller')],
      },
    });
    expect(look('basket-sneaking', purchase)).toEqual([]);
  });
});
