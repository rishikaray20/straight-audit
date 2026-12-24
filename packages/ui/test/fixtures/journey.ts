// A dossier and an assessment written by hand, with something in every place a view can show.
import {
  type Assessment,
  type Change,
  type Control,
  type Dossier,
  type Finding,
  type Origin,
  PATTERNS,
  type PackData,
  type Paise,
  type PatternId,
  readLedger,
  type Section,
  type Shot,
  type ShotRef,
} from '@straight-audit/core';
import { makeJourney, makeObservation, PAGE, rupees, scriptOrigin } from '../../../core/test/fixtures/build.ts';
import { PICTURES } from '../../../core/test/fixtures/random.ts';

const [PICTURE] = PICTURES;
export const shotRef = (id: string): ShotRef => ({ id, hash: PICTURE.hash, w: 780, h: 1688, scale: 2, painted: [] });

const upsell: Origin = {
  from: 'script',
  block: 'care-block',
  chain: [
    { url: 'http://localhost:4600/scripts/framework.js', name: 'framework.js', library: true },
    { url: 'http://localhost:4600/scripts/care-upsell.js', name: 'care-upsell.js', library: false },
  ],
};
const control = (id: string, input: Partial<Control> & Pick<Control, 'text' | 'kind' | 'rect'>): Control => ({
  id,
  group: 'cover',
  fontPx: 17,
  contrast: 7.5,
  inView: true,
  origin: upsell,
  ...input,
});

const kurta = { label: 'Block print kurta', amount: rupees(1299), region: 'cart-line' as const };
const cover = { label: 'Fabric care cover', amount: rupees(99), region: 'cart-line' as const, origin: upsell };
const platform = { label: 'Platform fee', amount: rupees(29), origin: scriptOrigin('checkout-fees.js') };
const total = (amount: number) => ({ label: 'Total', amount: rupees(amount) });

export const purchase = () =>
  makeJourney([
    makeObservation(0, 'product', {
      offer: { title: 'Block print kurta, madder red', variant: 'M', price: rupees(1299), inStock: true },
      rows: [{ ...kurta, region: 'product' }],
      timers: [{ id: 'o1.t1', text: 'Sale ends in 09:59', remainingMs: 599_000, origin: scriptOrigin('sale-bar.js') }],
      shot: shotRef('s1'),
    }),
    makeObservation(1, 'cart', {
      rows: [kurta, cover, total(1398)],
      controls: [
        control('o2.c1', { text: 'Yes, protect it', kind: 'accept', rect: { x: 18, y: 300, w: 354, h: 52 } }),
        control('o2.c2', {
          text: 'No, I like stains',
          kind: 'decline',
          rect: { x: 95, y: 396, w: 200, h: 32 },
          fontPx: 12,
          contrast: 2.6,
        }),
      ],
      shot: shotRef('s2'),
    }),
    makeObservation(2, 'address', { rows: [total(1398)], shot: shotRef('s3') }),
    makeObservation(3, 'payment', { rows: [kurta, cover, platform, total(1430)], shot: shotRef('s4') }),
  ]);

/** A small real picture for each one the purchase names. The check of a file wants every one of them. */
export const KEPT_SHOTS: readonly Shot[] = ['s1', 's2', 's3', 's4'].map((id) => ({ id, webp: PICTURE.webp }));

const cancel = () =>
  makeJourney([makeObservation(0, 'account'), makeObservation(1, 'cancel')], { id: 'j-cancel', purpose: 'cancel' });

const finding = (input: Partial<Finding> & Pick<Finding, 'id' | 'pattern' | 'say' | 'records' | 'at'>): Finding => ({
  strength: 'found',
  check: `${input.say}.check`,
  words: {},
  measures: [],
  origin: PAGE,
  ...input,
});
const paise = (name: string, amount: number, from: string[]): Finding['measures'][number] => ({
  name,
  unit: 'paise',
  value: rupees(amount),
  how: name === 'remainder' ? 'remainder' : 'amount',
  from,
});

export const FINDINGS: readonly Finding[] = [
  finding({
    id: 'false-urgency-1',
    pattern: 'false-urgency',
    say: 'finding.urgency.restarted',
    words: { shown: '09:59' },
    records: ['o1.t1', 't1', 't2'],
    at: 'o1',
    origin: scriptOrigin('sale-bar.js'),
  }),
  finding({
    id: 'basket-sneaking-1',
    pattern: 'basket-sneaking',
    say: 'finding.sneak.item',
    words: { label: 'Fabric care cover' },
    measures: [paise('amount', 99, ['o2.r2'])],
    records: ['o2.r2'],
    at: 'o2',
    origin: upsell,
  }),
  finding({
    id: 'interface-interference-1',
    pattern: 'interface-interference',
    say: 'finding.interference.both',
    check: 'finding.interference.check',
    words: { accept: 'Yes, protect it', decline: 'No, I like stains' },
    measures: [{ name: 'smaller', unit: 'percent', value: 65, how: 'area-ratio', from: ['o2.c2', 'o2.c1'] }],
    records: ['o2.c1', 'o2.c2'],
    at: 'o2',
    origin: upsell,
  }),
  finding({
    id: 'confirm-shaming-1',
    pattern: 'confirm-shaming',
    strength: 'needs-eyes',
    say: 'finding.shaming.wording',
    words: { decline: 'No, I like stains' },
    records: ['o2.c2'],
    at: 'o2',
    origin: upsell,
  }),
  finding({
    id: 'drip-pricing-1',
    pattern: 'drip-pricing',
    say: 'finding.drip.fee',
    words: { label: 'Platform fee', step: 'the last step' },
    measures: [paise('amount', 29, ['o4.r3'])],
    records: ['o4.r3'],
    at: 'o4',
    origin: scriptOrigin('checkout-fees.js'),
  }),
  finding({
    id: 'drip-pricing-2',
    pattern: 'drip-pricing',
    say: 'finding.drip.remainder',
    measures: [paise('remainder', 3, ['o4.r4'])],
    records: ['o4.r4'],
    at: 'o4',
    origin: { from: 'unknown', why: 'no-stack' },
  }),
  finding({
    id: 'subscription-trap-1',
    pattern: 'subscription-trap',
    strength: 'needs-eyes',
    say: 'finding.trap.steps',
    measures: [
      { name: 'subscribeSteps', unit: 'count', value: 2, how: 'steps', from: [] },
      { name: 'cancelSteps', unit: 'count', value: 9, how: 'steps', from: ['cancel:o1', 'cancel:o2'] },
    ],
    records: ['cancel:o1', 'cancel:o2'],
    at: 'cancel:o2',
  }),
];

const MISSING: Partial<Record<PatternId, Section['missing']>> = {
  'saas-billing': ['subscribe-recorded'],
  'disguised-ads': ['person-needed'],
  'rogue-malware': ['person-needed'],
};
const QUESTIONS: Partial<Record<PatternId, string>> = {
  'false-urgency': 'question.false-urgency',
  'disguised-ads': 'question.disguised-ads',
  'rogue-malware': 'question.rogue-malware',
};
export const ANSWER = {
  pattern: 'rogue-malware',
  text: 'Yes. We reviewed every tag in our tag manager.',
  at: '2026-12-23T11:00:00.000Z',
};

const sectionFor = (pattern: PatternId, findings: readonly Finding[]): Section => {
  const own = findings.filter((item) => item.pattern === pattern);
  const missing = MISSING[pattern] ?? [];
  const seen = own.some(({ strength }) => strength === 'found') ? 'found' : 'needs-eyes';
  const question = QUESTIONS[pattern];
  return {
    pattern,
    verdict: own.length > 0 ? seen : missing.length > 0 ? 'loose-end' : 'straight',
    findings: own.map(({ id }) => id),
    missing,
    ...(question && { question }),
    ...(ANSWER.pattern === pattern && { answer: ANSWER }),
  };
};

export interface Shown {
  readonly dossier: Dossier;
  readonly assessment: Assessment;
  readonly pack: PackData;
}

const emptyPack = (seal: string): PackData => ({
  format: 'straight-audit-pack',
  schema: 1,
  records: [],
  shots: [],
  seal,
});

export const richReport = (findings: readonly Finding[] = FINDINGS): Shown => {
  const dossier: Dossier = { purchase: purchase(), cancel: cancel(), answers: [ANSWER] };
  return {
    dossier,
    assessment: {
      schema: 1,
      sections: PATTERNS.map((pattern) => sectionFor(pattern, findings)),
      findings: [...findings],
      ledger: readLedger(purchase()),
    },
    pack: emptyPack('5e'.repeat(32)),
  };
};

/** Nothing was recorded, so every pattern is a loose end. */
export const emptyReport = (): Shown => ({
  dossier: { answers: [] },
  assessment: {
    schema: 1,
    sections: PATTERNS.map((pattern) => ({
      pattern,
      verdict: 'loose-end',
      findings: [],
      missing: ['recording-finished', 'product-seen'],
    })),
    findings: [],
    ledger: null,
  },
  pack: emptyPack('0'.repeat(64)),
});

export const LONG_WORD = 'a'.repeat(300);
export const HOSTILE = '<img src=x onerror="document.title=1">\u201c</script>';
export const asPaise = (amount: number) => amount as Paise;

const change = (input: Partial<Change> & Pick<Change, 'kind'>): Change => ({
  pattern: 'drip-pricing',
  label: 'Platform fee',
  breaks: true,
  ...input,
});
/** One of each sort of change, and one that came without its numbers. */
export const CHANGES: readonly Change[] = [
  change({ kind: 'resolved', pattern: 'nagging', label: 'Newsletter box', breaks: false }),
  change({ kind: 'new-fee', after: 2_900, unit: 'paise' }),
  change({ kind: 'amount-changed', label: 'Delivery', before: 4_900, after: 7_900, unit: 'paise', breaks: false }),
  change({ kind: 'prominence-changed', pattern: 'interface-interference', label: 'No, I like stains' }),
];
