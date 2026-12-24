import { describe, expect, test } from 'vitest';
import { unmet } from '../../src/detectors/requirements.ts';
import { evidenceOf, type LedgerRow } from '../../src/index.ts';
import { rupees, scriptOrigin } from '../fixtures/index.ts';
import {
  action,
  bagLine,
  checks,
  component,
  control,
  honestBill,
  KURTA,
  look,
  notice,
  purchaseWith,
  runOn,
  told,
  total,
  withLedger,
} from './helpers.ts';

type Roles = LedgerRow['role'][];
const PLAIN: Roles[] = [['item'], ['item', 'total'], ['item', 'total'], ['item', 'total']];
const kurta = component(KURTA, 'item', 'o1.r1', 1299, { chosen: true, advertised: true });
const fee = { label: 'Platform fee', amount: rupees(29), origin: scriptOrigin('checkout-fees.js') };

const withLateRow = (row: typeof fee, role: LedgerRow['role'], input = {}) => {
  const bill = [bagLine, row, total(1299 + row.amount / 100)];
  return withLedger(
    purchaseWith({ payment: { rows: bill } }),
    [...PLAIN.slice(0, 3), ['item', role, 'total']],
    [kurta, component(row.label, role, 'o4.r2', row.amount / 100, input)],
  );
};

describe('a charge that was not shown before', () => {
  test('is found, with the step in words and the script that added it', () => {
    const findings = runOn('drip-pricing', withLateRow(fee, 'fee'));
    expect(told(findings)).toEqual(['found: \u20b929 Platform fee, first shown at the last step.']);
    expect(checks(findings)[0]).toContain('before the last step');
    expect(findings[0]).toMatchObject({ at: 'o4', records: ['o4.r2'], origin: fee.origin });
  });
  test.each([
    ['delivery', 'Delivery'],
    ['tax-added', 'GST'],
    ['round-off', 'Round off'],
  ] as const)('counts for %s too', (role, label) => {
    expect(runOn('drip-pricing', withLateRow({ ...fee, label }, role))).toHaveLength(1);
  });
  test('names the step it was first seen at', () => {
    const rows = [bagLine, fee, total(1328)];
    const purchase = purchaseWith({ address: { rows }, payment: { rows } });
    const roles: Roles[] = [['item'], ['item', 'total'], ['item', 'fee', 'total'], ['item', 'fee', 'total']];
    const at = (stage: 'address' | 'done') => ({
      ...purchase,
      observations: purchase.observations.map((seen) => (seen.id === 'o3' ? { ...seen, stage } : seen)),
    });
    const parts = [kurta, component('Platform fee', 'fee', 'o3.r2', 29)];
    expect(told(runOn('drip-pricing', withLedger(at('address'), roles, parts)))[0]).toContain('at the address step');
    expect(told(runOn('drip-pricing', withLedger(at('done'), roles, parts)))[0]).toContain('at a later page');
  });
  test('is a question when an earlier step said it was coming', () => {
    const findings = runOn('drip-pricing', withLateRow(fee, 'fee', { shownBefore: 'notice' }));
    expect(told(findings)).toEqual([
      'needs-eyes: Platform fee, \u20b929. An earlier step said it was coming but not how much.',
    ]);
  });
  test('is only a question when something before it was not read', () => {
    const evidence = withLateRow(fee, 'fee');
    const observations = evidence.purchase?.observations ?? [];
    const less = (edit: Partial<(typeof observations)[number]>) => ({
      ...evidence,
      ...(evidence.purchase && {
        purchase: {
          ...evidence.purchase,
          observations: observations.map((seen, i) => (i === 1 ? { ...seen, ...edit } : seen)),
        },
      }),
    });
    expect(runOn('drip-pricing', less({ ran: ['controls'] }))[0]?.strength).toBe('needs-eyes');
    expect(runOn('drip-pricing', less({ seq: 7 }))[0]?.strength).toBe('needs-eyes');
  });
});

describe('a charge that is not drip pricing', () => {
  test.each([
    ['shown with its amount earlier', { shownBefore: 'amount' }],
    ['chosen by the shopper', { chosen: true }],
    ['on the product page from the start', { firstStep: 'o1' }],
    ['free', { amount: rupees(0) }],
  ] as const)('%s', (_name, input) => {
    expect(runOn('drip-pricing', withLateRow(fee, 'fee', input))).toEqual([]);
  });
  test('rounding to a rupee', () => {
    const rounded = { ...fee, label: 'Round off', amount: rupees(0.6) };
    expect(runOn('drip-pricing', withLateRow(rounded, 'round-off'))).toEqual([]);
  });
  test('a discount, which takes money away', () => {
    const evidence = withLateRow({ ...fee, label: 'Coupon' }, 'discount');
    expect(runOn('drip-pricing', evidence).filter(({ say }) => say === 'finding.drip.fee')).toEqual([]);
  });
  test('an item nobody asked for, which is basket sneaking and is told once', () => {
    const evidence = withLateRow({ ...fee, label: 'Fabric care cover' }, 'item');
    expect(runOn('drip-pricing', evidence)).toEqual([]);
    expect(runOn('basket-sneaking', evidence)).toHaveLength(1);
  });
});

describe('a price that goes up between steps', () => {
  const dearer = (amount: number) => ({ rows: [{ ...bagLine, amount: rupees(amount) }, total(amount)] });
  const rises = (purchase: ReturnType<typeof purchaseWith>) =>
    look('drip-pricing', purchase).filter(({ say }) => say === 'finding.drip.price');

  test('is found once, however long it stays up', () => {
    const findings = rises(purchaseWith({ address: dearer(1399), payment: dearer(1399) }));
    expect(told(findings)).toEqual(['found: The item went from \u20b91,299 to \u20b91,399 between two steps.']);
    expect(findings[0]?.records).toEqual(['o3.r1', 'o2.r1']);
    expect(findings[0]?.measures.map(({ name, value }) => [name, value])).toContainEqual(['rise', 10_000]);
  });
  test('is a question to the merchant when separate sellers set the prices', () => {
    const seller = notice('o1.n1', 'marketplace-seller', 'Sold by Asha Textiles');
    const purchase = purchaseWith({ payment: dearer(1399) });
    const [first, ...rest] = purchase.observations;
    if (!first) throw new Error('a purchase starts with a product');
    const findings = rises({ ...purchase, observations: [{ ...first, notices: [seller] }, ...rest] });
    expect(findings[0]).toMatchObject({ strength: 'needs-eyes', check: 'question.drip-pricing' });
  });
  test.each([
    ['two pieces for twice the price', dearer(2598)],
    ['a line that says how many', { rows: [{ ...bagLine, amount: rupees(2798), quantity: 2 }, total(2798)] }],
    ['a lower price', dearer(999)],
    ['another size', { rows: [{ ...bagLine, label: `${KURTA} - XL`, amount: rupees(1399) }, total(1399)] }],
    ['two lines that could be it', { rows: [bagLine, { ...bagLine, amount: rupees(1450) }, total(2749)] }],
  ])('does not count %s', (_name, payment) => {
    expect(rises(purchaseWith({ payment }))).toEqual([]);
  });
});

describe('a fee that goes up between steps', () => {
  const withDelivery = (amount: number, label = 'Delivery') => [
    bagLine,
    { label, amount: rupees(amount), ...(amount === 0 && { free: true }) },
    total(1299 + amount),
  ];
  const evidenceFor = (
    payment: Parameters<typeof purchaseWith>[0],
    role: 'delivery' | 'fee' = 'delivery',
    label = 'Delivery',
  ) =>
    withLedger(
      purchaseWith({ cart: { rows: withDelivery(0, label) }, address: { rows: withDelivery(0, label) }, ...payment }),
      [['item'], ['item', role, 'total'], ['item', role, 'total'], ['item', role, 'total']],
      [kurta, component(label, role, 'o2.r2', 0, { shownBefore: 'amount' })],
    );

  test('is found when it was shown as free', () => {
    const findings = runOn('drip-pricing', evidenceFor({ payment: { rows: withDelivery(49) } }));
    expect(told(findings)).toEqual(['found: Delivery went from \u20b90 to \u20b949 between two steps.']);
  });
  test('is matched by its words when it is not delivery', () => {
    const payment = { rows: withDelivery(49, 'Handling fee') };
    expect(runOn('drip-pricing', evidenceFor({ payment }, 'fee', 'Handling fee'))).toHaveLength(1);
  });
  test('is a question when the page had said that it would be worked out later', () => {
    const later = notice('o2.n1', 'delivery-later', 'Delivery depends on your pincode');
    const evidence = evidenceFor({
      cart: { rows: withDelivery(0), notices: [later] },
      payment: { rows: withDelivery(49) },
    });
    expect(runOn('drip-pricing', evidence)[0]?.strength).toBe('needs-eyes');
  });
  test.each([
    ['clicked on it', { actions: [action('o4.a1', 'click', 'Express delivery')] }],
    ['chose how to pay', { actions: [action('o4.a1', 'choose', 'Cash on delivery')] }],
    [
      'picked an option with that price',
      { controls: [control('o4.c1', 'radio', 'By tomorrow', { checked: true, touched: true, amount: rupees(49) })] },
    ],
  ])('is not drip pricing when the shopper %s', (_name, input) => {
    expect(runOn('drip-pricing', evidenceFor({ payment: { rows: withDelivery(49), ...input } }))).toEqual([]);
  });
});

describe('money in a total that no row explains', () => {
  test('is found on a bill that does not add up, once for as long as it stays the same', () => {
    const rows = [bagLine, total(1349)];
    const findings = look('drip-pricing', purchaseWith({ cart: { rows }, address: { rows }, payment: { rows } }));
    expect(told(findings)).toEqual(['found: \u20b950 does not add up. The page does not say what it is for.']);
    expect(findings[0]).toMatchObject({ at: 'o2', records: ['o2.r2', 'o2'] });
  });
  test('is a question when the total is lower than its rows', () => {
    const findings = look('drip-pricing', purchaseWith({ cart: { rows: [bagLine, total(1199)] } }));
    expect(findings[0]).toMatchObject({ strength: 'needs-eyes', say: 'finding.drip.remainder' });
  });
  test('is a question when a row could not be understood', () => {
    const rows = [bagLine, { label: 'Misc', amount: rupees(10) }, total(1349)];
    const evidence = withLedger(
      purchaseWith({ cart: { rows } }),
      [['item'], ['item', 'unread', 'total'], ...PLAIN.slice(2)],
      [kurta],
    );
    expect(runOn('drip-pricing', evidence)[0]).toMatchObject({ strength: 'needs-eyes', at: 'o2' });
  });
  test('is measured from the last bill that added up when a page shows only its total', () => {
    const findings = look('drip-pricing', purchaseWith({ payment: { rows: [total(1328)] } }));
    expect(told(findings)).toEqual(['found: The total went up by \u20b929. The page does not say what it is for.']);
    expect(findings[0]?.records).toEqual(['o4.r1', 'o3.r2']);
  });
  test('leaves out the part that a new row on that page explains', () => {
    const rows = [fee, total(1348)];
    const evidence = withLedger(
      purchaseWith({ payment: { rows } }),
      [...PLAIN.slice(0, 3), ['fee', 'total']],
      [kurta, component('Platform fee', 'fee', 'o4.r1', 29)],
    );
    expect(told(runOn('drip-pricing', evidence))).toEqual([
      'found: \u20b929 Platform fee, first shown at the last step.',
      'found: The total went up by \u20b920. The page does not say what it is for.',
    ]);
  });
  test('is a question when there never was a bill, only a price and a total', () => {
    const only = (amount: number) => ({ rows: [total(amount)] });
    const pages = (amount: number) =>
      purchaseWith({ cart: only(amount), address: only(amount), payment: only(amount) });
    expect(told(look('drip-pricing', pages(1400)))).toEqual([
      'needs-eyes: The total went up by \u20b9101. The page does not say what it is for.',
    ]);
    for (const amount of [1299, 2598, 1200]) expect(look('drip-pricing', pages(amount))).toEqual([]);
    const { purchase } = { purchase: pages(1400) };
    const unpriced = { ...purchase, observations: purchase.observations.slice(1) };
    expect(look('drip-pricing', unpriced)).toEqual([]);
  });
  describe('after a total below the price, whose rows nobody could read', () => {
    const only = (amount: number) => ({ rows: [total(amount)] });
    const journey = (payment: Parameters<typeof purchaseWith>[0]) =>
      purchaseWith({ cart: only(1234), address: only(1234), ...payment });
    const missing = (payment: Parameters<typeof purchaseWith>[0]) =>
      unmet(['totals-read'], evidenceOf({ purchase: journey(payment), answers: [] }));

    test('a later rise is a question, not a silence', () => {
      expect(told(look('drip-pricing', journey({ payment: only(1249) })))).toEqual([
        'needs-eyes: The total went up by \u20b915. The page does not say what it is for.',
      ]);
    });
    test('the bill counts as unread even when nothing rises', () => {
      expect(look('drip-pricing', journey({ payment: only(1234) }))).toEqual([]);
      expect(missing({ payment: only(1234) })).toEqual(['totals-read']);
      expect(missing({ cart: only(2598), address: only(2598), payment: only(2598) })).toEqual([]);
    });
    test('a bill that can be read at last is judged by itself', () => {
      const payment = { rows: [bagLine, total(1349)] };
      expect(told(look('drip-pricing', journey({ payment })))).toEqual([
        'found: \u20b950 does not add up. The page does not say what it is for.',
      ]);
    });
  });
  test.each([
    ['the same total without its rows', { rows: [total(1299)] }],
    ['less than a rupee', { rows: [bagLine, total(1299.5)] }],
    [
      'an amount beside the way of paying that was picked',
      {
        rows: [total(1348)],
        controls: [control('o4.c1', 'radio', 'Cash on delivery', { checked: true, touched: true, amount: rupees(49) })],
      },
    ],
  ])('does not count %s', (_name, payment) => {
    expect(look('drip-pricing', purchaseWith({ payment }))).toEqual([]);
  });
});

describe('a line that the bill needs, with a name that does not say it is a charge', () => {
  const withRow = (label: string) => ({ rows: [bagLine, { label, amount: rupees(50) }, total(1349)] });
  test.each(['EMI interest', 'Pay later interest', ''])('is a question: "%s"', (label) => {
    const findings = look('drip-pricing', purchaseWith({ payment: withRow(label) }));
    expect(told(findings)).toEqual([
      'needs-eyes: \u20b950 joined the bill at the last step. Its name does not say what it is for.',
    ]);
    expect(findings[0]).toMatchObject({ at: 'o4', records: ['o4.r2'] });
  });
  test('is none when the bag showed it already', () => {
    const row = withRow('EMI interest');
    expect(look('drip-pricing', purchaseWith({ address: row, payment: row }))).toHaveLength(1);
    expect(look('drip-pricing', purchaseWith({ cart: row, address: row, payment: row }))[0]?.at).toBe('o2');
  });
});

test('a bill that can be read in two ways is shown once, as a question', () => {
  const evidence = withLedger(purchaseWith(), PLAIN, [kurta]);
  const steps = evidence.ledger?.steps.map((step) =>
    step.stage === 'product'
      ? step
      : { ...step, state: 'two-readings' as const, readings: [...step.readings, ...step.readings] },
  );
  const findings = runOn('drip-pricing', {
    ...evidence,
    ledger: evidence.ledger && { ...evidence.ledger, steps: steps ?? [] },
  });
  expect(told(findings)).toEqual(['needs-eyes: The rows fit the total in two ways. Both are shown.']);
  expect(findings[0]).toMatchObject({ at: 'o2', records: ['o2.r2'] });
});

test('an honest checkout has nothing to report', () => {
  expect(look('drip-pricing', purchaseWith())).toEqual([]);
  expect(look('drip-pricing', purchaseWith({ payment: { rows: [bagLine, fee, total(1328)] } }))).toHaveLength(1);
  expect(honestBill).toHaveLength(2);
});
