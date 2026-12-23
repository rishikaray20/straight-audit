import type { Journey, Observation, Origin, Paise, PriceRow, Stage } from '../../src/index.ts';

export const rupees = (amount: number) => Math.round(amount * 100) as Paise;
export const PAGE: Origin = { from: 'page' };
export const scriptOrigin = (name: string): Origin => ({
  from: 'script',
  chain: [{ url: `http://localhost:4600/scripts/${name}`, name, library: false }],
});

type RowInput = Partial<PriceRow> & Pick<PriceRow, 'label' | 'amount'>;

const ALL_RAN: Observation['ran'] = [
  'rows',
  'controls',
  'timers',
  'claims',
  'dialogs',
  'items',
  'fields',
  'notices',
  'frames',
];
const at = (seq: number) => `2026-12-23T10:0${Math.floor(seq / 6)}:${String((seq % 6) * 10).padStart(2, '0')}.000Z`;

export const makeRow = (id: string, index: number, input: RowInput): PriceRow => ({
  id,
  shown: String(input.amount / 100),
  minus: false,
  struck: false,
  region: 'summary',
  group: 'bill',
  emphasis: /total/i.test(input.label) ? 2 : 0,
  rect: { x: 18, y: 112 + index * 52, w: 276, h: 46 },
  origin: PAGE,
  ...input,
});

export const makeObservation = (
  seq: number,
  stage: Stage,
  input: Partial<Omit<Observation, 'rows'>> & { rows?: RowInput[] } = {},
): Observation => {
  const { rows = [], ...rest } = input;
  const id = `o${seq + 1}`;
  return {
    id,
    seq,
    at: at(seq),
    host: 'runner',
    visit: 'v1',
    site: 'http://localhost:4600',
    path: `/${stage}`,
    title: 'Kapas Lane',
    stage,
    viewport: { w: 390, h: 844 },
    controls: [],
    timers: [],
    claims: [],
    dialogs: [],
    items: [],
    fields: [],
    notices: [],
    frames: [],
    actions: [],
    ran: ALL_RAN,
    ...rest,
    rows: rows.map((row, index) => makeRow(`${id}.r${index + 1}`, index, row)),
  };
};

export const makeJourney = (observations: Observation[], input: Partial<Journey> = {}): Journey => ({
  schema: 1,
  id: 'j-fixture',
  purpose: 'purchase',
  site: 'http://localhost:4600',
  startedAt: '2026-12-23T10:00:00.000Z',
  finished: { at: '2026-12-23T10:05:00.000Z', observations: observations.length },
  observations,
  timerReadings: [],
  ...input,
});
