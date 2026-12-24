// Made-up journeys with one to five scripts, and the assessment each would get. They let every layout
// be looked at and tested without waiting for a detector to find it. The published page never uses them.
import {
  type Assessment,
  type Finding,
  formatRupees,
  type Journey,
  type LedgerRow,
  type Observation,
  type Origin,
  PATTERNS,
  type Paise,
  type PriceRow,
  type Section,
  type Stage,
} from '@straight-audit/core';

const paise = (rupees: number) => (rupees * 100) as Paise;
const SHOP = 'https://shop.example.com';
const START = Date.UTC(2026, 11, 23, 10);
const STAGES: readonly Stage[] = ['product', 'cart', 'address', 'payment'];

interface Trick {
  readonly script: string;
  readonly label: string;
  readonly rupees: number;
  readonly from: number;
  readonly pattern: 'basket-sneaking' | 'drip-pricing';
  readonly say: string;
}
const FEE = { pattern: 'drip-pricing', say: 'finding.drip.fee', from: 3 } as const;
const TRICKS: readonly Trick[] = [
  { ...FEE, script: 'checkout-fees.js', label: 'Platform fee', rupees: 29 },
  {
    script: 'care-upsell.js',
    label: 'Fabric care cover',
    rupees: 99,
    from: 1,
    pattern: 'basket-sneaking',
    say: 'finding.sneak.item',
  },
  {
    script: 'gift-wrap.js',
    label: 'Gift wrapping',
    rupees: 49,
    from: 2,
    pattern: 'basket-sneaking',
    say: 'finding.sneak.ticked',
  },
  { ...FEE, script: 'seller-tools-checkout.bundle.js', label: 'Seller handling charge', rupees: 15 },
  { ...FEE, script: 'round-up.js', label: 'Rounded up for a cause', rupees: 8 },
];

/** Tricks in the order the shop's page shows them. */
const tricksFor = (scripts: number) => TRICKS.slice(0, scripts).toSorted((left, right) => left.from - right.from);

const madeBy = (script: string): Origin => ({
  from: 'script',
  chain: [{ url: `${SHOP}/${script}`, name: script, library: false }],
});

const toRow = (id: string, index: number, label: string, rupees: number, origin: Origin): PriceRow => ({
  id: `${id}.r${index + 1}`,
  label,
  shown: formatRupees(paise(rupees)),
  amount: paise(rupees),
  minus: false,
  struck: false,
  region: 'summary',
  group: 'bill',
  emphasis: 0,
  rect: { x: 18, y: 200 + index * 46, w: 276, h: 46 },
  origin,
});

const TOTAL = 'Total';
const KURTA = { label: 'Block print kurta', rupees: 1299 } as const;

export const observe = (seq: number, scripts: number, visit = 'v1'): Observation => {
  const id = `o${seq + 1}`;
  const added = tricksFor(scripts).filter(({ from }) => from <= seq);
  const rows = [
    toRow(id, 0, KURTA.label, KURTA.rupees, { from: 'page' }),
    ...added.map(({ label, rupees, script }, index) => toRow(id, index + 1, label, rupees, madeBy(script))),
  ];
  const total = rows.reduce((sum, { amount }) => sum + amount, 0) / 100;
  return {
    ...{ id, seq, visit, host: 'demo', site: SHOP, path: `/${STAGES[seq]}`, title: 'Kapas Lane' },
    at: new Date(START + seq * 20_000).toISOString(),
    stage: STAGES[seq] ?? 'other',
    ...(seq === 0 && { offer: { title: KURTA.label, price: paise(KURTA.rupees), inStock: true } }),
    viewport: { w: 312, h: 600 },
    rows: [...rows, { ...toRow(id, rows.length, TOTAL, total, { from: 'page' }), emphasis: 2 }],
    ...{ controls: [], timers: [], claims: [], dialogs: [], items: [], fields: [] },
    ...{ notices: [], frames: [], actions: [], ran: ['rows'] },
  };
};

const FOLLOWED: Partial<Record<Section['pattern'], Pick<Section, 'verdict' | 'missing'>>> = {
  'subscription-trap': { verdict: 'loose-end', missing: ['cancel-recorded'] },
  'saas-billing': { verdict: 'loose-end', missing: ['subscribe-recorded'] },
  'disguised-ads': { verdict: 'loose-end', missing: ['person-needed'] },
  'rogue-malware': { verdict: 'loose-end', missing: ['person-needed'] },
};

const toFinding = (trick: Trick, seen: Observation, index: number): Finding => {
  const row = seen.rows.find(({ label }) => label === trick.label);
  const records = row ? [row.id] : [];
  return {
    ...{ id: `f${index + 1}`, pattern: trick.pattern, strength: 'found', say: trick.say, check: `${trick.say}.check` },
    words: { label: trick.label, step: seen.stage === 'payment' ? 'the last step' : `the ${seen.stage}` },
    measures: [{ name: 'amount', unit: 'paise', value: paise(trick.rupees), how: 'amount', from: records }],
    records,
    at: seen.id,
    origin: madeBy(trick.script),
  };
};

const SHAMING: Finding = {
  ...{ id: 'f9', pattern: 'confirm-shaming', strength: 'needs-eyes' },
  ...{ say: 'finding.shaming.wording', check: 'finding.shaming.wording.check' },
  words: { decline: 'No, I like stains' },
  ...{ measures: [], records: [], at: 'o2', origin: madeBy('care-upsell.js') },
};

const toSection = (pattern: Section['pattern'], findings: readonly Finding[], over: boolean): Section => {
  const own = findings.filter((finding) => finding.pattern === pattern);
  const [first] = own;
  if (first) return { pattern, verdict: first.strength, findings: own.map(({ id }) => id), missing: [] };
  if (!over) return { pattern, verdict: 'loose-end', findings: [], missing: ['recording-finished'] };
  return { pattern, findings: [], verdict: 'straight', missing: [], ...FOLLOWED[pattern] };
};

const totalOf = ({ rows }: Observation) => rows.at(-1)?.amount ?? paise(0);

const toLedgerRow = ({ id, label, amount }: PriceRow): LedgerRow =>
  label === TOTAL
    ? { row: id, label, amount, role: 'total', sign: 0 }
    : { row: id, label, amount, role: 'item', sign: 1 };

/** The assessment of as much of a made-up journey as has been seen. */
export const assessMadeUp = (observations: readonly Observation[], scripts: number): Assessment => {
  const over = observations.length === STAGES.length;
  const added = tricksFor(scripts).flatMap((trick, index) => {
    const seen = observations[trick.from];
    return seen ? [toFinding(trick, seen, index)] : [];
  });
  const findings = over && scripts > 1 ? [...added, SHAMING] : added;
  const totals = observations.map(totalOf);
  return {
    schema: 1,
    findings,
    sections: PATTERNS.map((pattern) => toSection(pattern, findings, over)),
    ledger: {
      components: [],
      first: totals[0] ?? null,
      last: totals.at(-1) ?? null,
      steps: observations.map((seen) => ({
        observation: seen.id,
        stage: seen.stage,
        state: 'balanced',
        readings: [
          {
            rows: seen.rows.map(toLedgerRow),
            total: totalOf(seen),
            remainder: 0 as Paise,
            changes: 0,
          },
        ],
      })),
    },
  };
};

export const journeyWith = (scripts: number): Journey => ({
  ...{ schema: 1, id: 'j-scene', purpose: 'purchase', site: SHOP },
  startedAt: new Date(START).toISOString(),
  finished: { at: new Date(START + 90_000).toISOString(), observations: STAGES.length },
  observations: STAGES.map((_, seq) => observe(seq, scripts)),
  timerReadings: [],
});
