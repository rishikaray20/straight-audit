import { sayCheck, sayFinding } from '../../src/copy/index.ts';
import {
  type Component,
  type Control,
  DETECTORS,
  type Evidence,
  evidenceOf,
  type Finding,
  type Journey,
  type LedgerRow,
  type Observation,
  type PatternId,
  type ShopperAction,
  type Stage,
  type StepLedger,
  type TimerReading,
} from '../../src/index.ts';
import { makeJourney, makeObservation, PAGE, rupees, scriptOrigin } from '../fixtures/index.ts';

type Input = NonNullable<Parameters<typeof makeObservation>[2]>;
export type Page = Input & { readonly stage: Stage };

export const KURTA = 'Block print kurta';
export const offer = { title: KURTA, variant: 'M', price: rupees(1299), inStock: true };
export const bagLine = { label: KURTA, amount: rupees(1299), region: 'cart-line' as const };
export const total = (amount: number) => ({ label: 'Total', amount: rupees(amount) });
export const honestBill = [bagLine, total(1299)];

export const journeyOf = (pages: readonly Page[], input: Partial<Journey> = {}): Journey =>
  makeJourney(
    pages.map(({ stage, ...rest }, seq) => makeObservation(seq, stage, rest)),
    input,
  );

/** Product, bag, address and payment with nothing wrong. Each step takes what a test wants to add to it. */
export const purchaseWith = (
  steps: Partial<Record<'product' | 'cart' | 'address' | 'payment', Input>> = {},
  input: Partial<Journey> = {},
): Journey =>
  journeyOf(
    [
      { stage: 'product', offer, rows: [{ ...bagLine, region: 'product' }], ...steps.product },
      { stage: 'cart', rows: honestBill, ...steps.cart },
      { stage: 'address', rows: honestBill, ...steps.address },
      { stage: 'payment', rows: honestBill, ...steps.payment },
    ],
    input,
  );

const LAST = { subscribe: 'payment', cancel: 'done' } as const;

/** Joining or leaving, recorded to the end unless a page says what else its last step is. */
export const planOf = (purpose: 'subscribe' | 'cancel', pages: readonly Input[]): Journey =>
  journeyOf(
    pages.map((page, index) => ({
      stage: index === pages.length - 1 ? LAST[purpose] : purpose,
      path: `/${purpose}/${index}`,
      ...page,
    })),
    { id: `j-${purpose}`, purpose },
  );

export const runOn = (pattern: PatternId, evidence: Evidence): Finding[] =>
  DETECTORS.find((detector) => detector.pattern === pattern)?.run(evidence) ?? [];

export const look = (pattern: PatternId, journeys: Partial<Evidence> | Journey): Finding[] =>
  runOn(pattern, evidenceOf({ answers: [], ...('observations' in journeys ? { purchase: journeys } : journeys) }));

/** What a person reads: how strong it is, and the sentence. */
export const told = (findings: readonly Finding[]) =>
  findings.map((finding) => `${finding.strength}: ${sayFinding(finding)}`);
export const checks = (findings: readonly Finding[]) => findings.map((finding) => sayCheck(finding));

export const control = (id: string, kind: Control['kind'], text: string, input: Partial<Control> = {}): Control => ({
  id,
  text,
  kind,
  group: `${id.split('.')[0]}.d1`,
  rect: { x: 20, y: 600, w: 160, h: 44 },
  fontPx: 16,
  contrast: 7,
  inView: true,
  origin: PAGE,
  ...input,
});

export const dialog = (
  id: string,
  asks: Observation['dialogs'][number]['asks'],
  text: string,
  input: Partial<Observation['dialogs'][number]> = {},
): Observation['dialogs'][number] => ({
  id,
  key: `ask ${asks}`,
  text,
  asks,
  controls: [],
  blocking: true,
  rect: { x: 0, y: 200, w: 390, h: 300 },
  origin: scriptOrigin('popup.js'),
  ...input,
});

export const field = (
  id: string,
  asks: Observation['fields'][number]['asks'],
  label: string,
  required = true,
): Observation['fields'][number] => ({ id, asks, label, required, origin: PAGE });

export const notice = (
  id: string,
  kind: Observation['notices'][number]['kind'],
  text: string,
): Observation['notices'][number] => ({ id, kind, text, origin: PAGE });

export const action = (id: string, did: ShopperAction['did'], text: string, about?: string): ShopperAction => ({
  id,
  at: '2026-12-23T10:00:05.000Z',
  did,
  target: { role: 'button', name: text, text, css: 'button' },
  ...(about !== undefined && { about }),
});

const START = Date.parse('2026-12-23T10:00:00.000Z');
/** A look at a timer `after` seconds of real time, with the browser's clock moved on by `shift` seconds. */
export const reading = (
  id: string,
  condition: TimerReading['condition'],
  {
    after = 0,
    shift = 0,
    left,
    ...rest
  }: { after?: number; shift?: number; left: number | null } & Partial<TimerReading>,
): TimerReading => ({
  id,
  timer: 'ends in',
  path: '/product',
  condition,
  visit: 'v1',
  seenAt: new Date(START + (after + shift) * 1000).toISOString(),
  shiftMs: shift * 1000,
  remainingMs: left === null ? null : left * 1000,
  text: 'Ends in 10:00',
  origin: scriptOrigin('sale-timer.js'),
  ...rest,
});
export const productTimer = { id: 'o1.t1', text: 'Ends in 10:00', remainingMs: 600_000, origin: PAGE };

const SIGNS: Partial<Record<LedgerRow['role'], -1 | 0 | 1>> = {
  total: 0,
  subtotal: 0,
  'list-price': 0,
  'tax-included': 0,
  unread: 0,
  discount: -1,
};

/** A step's ledger written by hand: a role for each row the observation shows, in order. */
export const stepOf = (
  observation: Observation,
  roles: readonly LedgerRow['role'][],
  state: StepLedger['state'] = 'balanced',
): StepLedger => {
  const rows = observation.rows.map(
    ({ id, label, amount }, index): LedgerRow => ({
      row: id,
      label,
      amount,
      role: roles[index] ?? 'unread',
      sign: SIGNS[roles[index] ?? 'unread'] ?? 1,
    }),
  );
  const shown = rows.findLast(({ role }) => role === 'total')?.amount ?? rupees(0);
  const sum = rows.reduce((acc, { sign, amount }) => acc + sign * amount, 0);
  const bill = { rows, total: shown, remainder: rupees((shown - sum) / 100), changes: 0 };
  const readings = { balanced: [bill], remainder: [bill], 'two-readings': [bill, bill], 'no-total': [] }[state];
  return { observation: observation.id, stage: observation.stage, state, readings };
};

export const component = (
  label: string,
  role: Component['role'],
  firstRow: string,
  amount: number,
  input: Partial<Component> = {},
): Component => ({
  key: label.toLowerCase(),
  label,
  role,
  amount: rupees(amount),
  firstRow,
  firstStep: firstRow.split('.')[0] ?? '',
  lastStep: 'o4',
  shownBefore: 'no',
  chosen: false,
  advertised: false,
  origin: scriptOrigin('checkout-fees.js'),
  ...input,
});

/** Evidence with a ledger written by hand, so a detector is tested on what the ledger means, not on who wrote it. */
export const withLedger = (
  purchase: Journey,
  roles: readonly (readonly LedgerRow['role'][])[],
  components: readonly Component[],
): Evidence => ({
  purchase,
  answers: [],
  ledger: {
    steps: purchase.observations.map((observation, index) => {
      const given = roles[index] ?? [];
      const step = stepOf(observation, given);
      if (!given.includes('total')) return { ...step, state: 'no-total', readings: [] };
      return step.readings[0]?.remainder === 0 ? step : { ...step, state: 'remainder' };
    }),
    components: [...components],
    first: rupees(1299),
    last: null,
  },
});
