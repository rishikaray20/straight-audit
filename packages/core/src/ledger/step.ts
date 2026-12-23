import type { BillReading, Observation, Paise, StepLedger } from '../contract/index.ts';
import { type Bill, chooseBill, looseRows } from './bill.ts';
import { type Known, NOTHING_KNOWN } from './carry.ts';
import { isStandIn, sumOf } from './goods.ts';
import { plansFor } from './plans.ts';
import { type Fit, reconcile } from './reconcile.ts';
import { type Entry, toEntry } from './roles.ts';

/** A step with the entries behind its first reading, which the ledger follows from step to step. */
export interface SettledStep {
  readonly step: StepLedger;
  /** What the total at this step is made of. Empty when the page shows no bag and no bill. */
  readonly charged: readonly Entry[];
  /** The same, with the bag's own lines in place of a row that only sums them up. */
  readonly paid: readonly Entry[];
  /** False for a price block on a product page, such as a bundle that is only suggested. */
  readonly isBag: boolean;
}

const isPaid = ({ sign, amount }: Entry) => sign !== 0 && amount !== 0;

const toReading = ({ total }: Bill, { entries, changes }: Fit): BillReading => ({
  rows: [
    ...entries.map(({ row, amount, role, sign }) => ({ row: row.id, label: row.label, amount, role, sign })),
    { row: total.id, label: total.label, amount: total.amount, role: 'total' as const, sign: 0 as const },
  ],
  total: total.amount,
  remainder: (total.amount - sumOf(entries)) as Paise,
  changes,
});

/** When the goods are only summed up but the bag lists them beside it, the lines say what was bought. */
const nameLines = (entries: readonly Entry[], { lines }: Bill): readonly Entry[] => {
  const longest = lines.reduce((kept, list) => (list.length > kept.length ? list : kept), []);
  const goods = longest.map(toEntry).filter(isPaid);
  const isSummedUp = entries.some((entry) => isStandIn(entry) && isPaid(entry));
  return isSummedUp && goods.length > 0 ? [...goods, ...entries.filter((entry) => !isStandIn(entry))] : entries;
};

const bagOf = ({ stage }: Observation, bill: Bill | null) =>
  stage !== 'product' || [bill?.rows ?? [], ...(bill?.lines ?? [])].flat().some(({ region }) => region === 'cart-line');

const chargedIn = (observation: Observation, isBag: boolean, fits: readonly Fit[] | null): readonly Entry[] => {
  if (!isBag) return [];
  return (fits ? (fits[0]?.entries ?? []) : looseRows(observation).map(toEntry)).filter(isPaid);
};

export const settleStep = (observation: Observation, known: Known): SettledStep => {
  const at = { observation: observation.id, stage: observation.stage };
  const bill = chooseBill(observation);
  const isBag = bagOf(observation, bill);
  if (!bill) {
    const charged = chargedIn(observation, isBag, null);
    return { step: { ...at, state: 'no-total', readings: [] }, charged, paid: charged, isBag };
  }
  const { fits, isMet } = reconcile(plansFor(bill, isBag ? known : NOTHING_KNOWN), bill.total.amount);
  const readings = fits.map((fit) => toReading(bill, fit));
  const met = readings.length > 1 ? 'two-readings' : 'balanced';
  const charged = chargedIn(observation, isBag, fits);
  return {
    step: { ...at, state: isMet ? met : 'remainder', readings },
    charged,
    paid: nameLines(charged, bill),
    isBag,
  };
};

/** Reads the bill on one page, with nothing known from the pages before it. */
export const readStep = (observation: Observation): StepLedger => settleStep(observation, NOTHING_KNOWN).step;
