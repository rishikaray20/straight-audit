import type {
  BillReading,
  Component,
  Journey,
  Ledger,
  LedgerRow,
  Observation,
  Paise,
  PriceRow,
  Role,
  StepLedger,
} from '../contract/index.ts';

const ROLE_WORDS: readonly (readonly [RegExp, Role])[] = [
  [/sub\s*-?total/i, 'subtotal'],
  [/total|to pay|payable/i, 'total'],
  [/discount|coupon|off\b/i, 'discount'],
  [/delivery|shipping/i, 'delivery'],
  [/fee|charge/i, 'fee'],
];

const roleOf = (row: PriceRow): Role => ROLE_WORDS.find(([words]) => words.test(row.label))?.[1] ?? 'item';
const signOf = (role: Role): -1 | 0 | 1 => {
  if (role === 'discount') return -1;
  return role === 'total' || role === 'subtotal' ? 0 : 1;
};

const readRow = (row: PriceRow): LedgerRow => {
  const role = roleOf(row);
  return { row: row.id, label: row.label, amount: row.amount, role, sign: signOf(role) };
};

const readBill = (rows: readonly PriceRow[]): BillReading | null => {
  const read = rows.map(readRow);
  const total = read.findLast((row) => row.role === 'total');
  if (!total) return null;
  const sum = read.reduce((acc, row) => acc + row.sign * row.amount, 0);
  return { rows: read, total: total.amount, remainder: (total.amount - sum) as Paise, changes: 0 };
};

export const readStep = (observation: Observation): StepLedger => {
  const reading = readBill(observation.rows);
  const at = { observation: observation.id, stage: observation.stage };
  if (!reading) return { ...at, state: 'no-total', readings: [] };
  return { ...at, state: reading.remainder === 0 ? 'balanced' : 'remainder', readings: [reading] };
};

const componentsOf = (journey: Journey, steps: readonly StepLedger[]): Component[] => {
  const seen = new Map<string, Component>();
  for (const step of steps) {
    for (const row of step.readings[0]?.rows ?? []) {
      if (row.sign === 0) continue;
      const known = seen.get(row.label);
      const source = journey.observations.flatMap((observation) => observation.rows).find(({ id }) => id === row.row);
      if (known) seen.set(row.label, { ...known, lastStep: step.observation });
      else if (source)
        seen.set(row.label, {
          key: row.label,
          label: row.label,
          role: row.role,
          amount: row.amount,
          firstRow: row.row,
          firstStep: step.observation,
          lastStep: step.observation,
          shownBefore: 'no',
          chosen: row.role === 'item',
          advertised: row.role === 'item',
          origin: source.origin,
        });
    }
  }
  return [...seen.values()];
};

export const readLedger = (journey: Journey): Ledger => {
  const steps = journey.observations.map(readStep);
  return {
    steps,
    components: componentsOf(journey, steps),
    first: journey.observations.find((observation) => observation.offer)?.offer?.price ?? null,
    last: steps.findLast((step) => step.readings.length > 0)?.readings[0]?.total ?? null,
  };
};
