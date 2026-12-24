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

describe('something that was only offered', () => {
  const choice = (text: string, amount: number, input: Partial<ReturnType<typeof control>> = {}) =>
    control('o2.c1', 'checkbox', text, { group: 'form', checked: false, amount: rupees(amount), ...input });
  /** The bag shows something to take or leave, and the payment page charges for it. */
  const charged = (label: string, amount: number, controls: ReturnType<typeof control>[], cart = {}) => {
    const rows = [bagLine, { label, amount: rupees(amount) }, total(1299 + amount)];
    const journey = purchaseWith({ cart: { rows: [bagLine, total(1299)], controls, ...cart }, payment: { rows } });
    return told([...look('basket-sneaking', journey), ...look('drip-pricing', journey)]);
  };
  const standard = control('o2.c3', 'radio', 'Standard delivery Free', { amount: rupees(0), checked: true });
  const express = control('o2.c4', 'radio', 'Express delivery \u20b999', { amount: rupees(99), checked: false });

  test.each([
    ['a box left alone', 'Gift wrap', 49, [choice('Add gift wrap for \u20b949', 49)]],
    ['a charge whose name says nothing', 'Priority handling', 49, [choice('Priority handling \u20b949', 49)]],
    ['the dearer of two ways to deliver', 'Express delivery', 99, [standard, express]],
  ])('is found when it is charged: %s', (_name, label, amount, controls) => {
    expect(charged(label, amount, controls)).toEqual([`found: ${label}, \u20b9${amount}. You did not add it.`]);
  });
  test('is found when its price stood in a line beside the box', () => {
    const line = { label: 'Gift wrap', amount: rupees(49), region: 'option' as const };
    const { amount: _, ...bare } = choice('Gift wrap', 49);
    expect(charged('Gift wrap', 49, [bare], { rows: [bagLine, line, total(1299)] })).toHaveLength(1);
  });
  test.each([
    ['ticked by the shopper', 'Gift wrap', 49, [choice('Gift wrap \u20b949', 49, { checked: true, touched: true })]],
    ['the way to deliver that was picked', 'Express delivery', 99, [{ ...express, checked: true }]],
    ['a way to deliver, on a page that shows none as picked', 'Express delivery', 99, [express]],
  ])('is not, when it was %s', (_name, label, amount, controls) => {
    expect(charged(label, amount, controls)).toEqual([]);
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

describe('an option that was already picked', () => {
  const option = (id: string, text: string, input = {}) => control(id, 'radio', text, { group: 'slot', ...input });
  const slow = option('o3.c1', 'Speed Post, 6 days');
  const quick = option('o3.c2', 'Air courier, tomorrow', { checked: true, amount: rupees(150) });
  const step = (...controls: ReturnType<typeof option>[]) => ({ controls });
  const seen = (...controls: ReturnType<typeof option>[]) =>
    look('basket-sneaking', purchaseWith({ address: step(...controls) }));

  test('is found when it costs money and one beside it does not', () => {
    expect(told(seen(slow, quick))).toEqual(['found: Air courier, tomorrow, \u20b9150, was already ticked.']);
  });
  test('is found when the other only costs less', () => {
    expect(seen({ ...slow, amount: rupees(40) }, quick)).toHaveLength(1);
  });
  test('and its line in the bill are one finding, and not a fee that came late', () => {
    const rows = [bagLine, { label: 'Air courier, tomorrow', amount: rupees(150) }, total(1449)];
    const purchase = purchaseWith({ address: { ...step(slow, quick), rows }, payment: { rows } });
    expect(look('basket-sneaking', purchase)).toHaveLength(1);
    expect(look('drip-pricing', purchase)).toEqual([]);
  });
  test.each([
    ['the shopper picked it', [slow, { ...quick, touched: true }]],
    ['it is the cheapest', [{ ...slow, amount: rupees(300) }, quick]],
    [
      'it costs nothing',
      [
        { ...slow, checked: true },
        { ...quick, checked: false },
      ],
    ],
    ['the other is part of another question', [{ ...slow, group: 'wrap' }, quick]],
    ['it is how to pay by the month', [slow, { ...quick, text: 'EMI for 3 months' }]],
  ] as const)('is left alone when %s', (_name, controls) => {
    expect(seen(...controls)).toEqual([]);
  });
  test('is left alone on the product page, where it is a size, and among plans', () => {
    const sizes = [
      option('o1.c1', 'Small', { amount: rupees(999) }),
      option('o1.c2', 'Large', { checked: true, amount: rupees(1299) }),
    ];
    expect(look('basket-sneaking', purchaseWith({ product: { offer, controls: sizes } }))).toEqual([]);
    const plans = planOf('subscribe', [{ controls: sizes }]);
    expect(look('basket-sneaking', { subscribe: plans })).toEqual([]);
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
