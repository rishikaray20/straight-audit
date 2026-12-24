// Ways to take an audit apart, for the properties that must hold whatever is taken.
import { type Dossier, type Journey, PURPOSES, type RequirementId, refIn, type Stage } from '../../src/index.ts';
import type { Chance } from './random.ts';

const PARTS = ['rows', 'controls', 'timers', 'claims', 'dialogs', 'items', 'fields', 'notices'] as const;

const journeysOf = (dossier: Dossier): Journey[] =>
  PURPOSES.map((purpose) => dossier[purpose]).filter((journey) => journey !== undefined);

export const refsIn = (dossier: Dossier): Set<string> =>
  new Set(
    journeysOf(dossier).flatMap(({ purpose, observations, timerReadings }) => [
      ...timerReadings.map(({ id }) => refIn(purpose, id)),
      ...observations.flatMap((observation) => [
        refIn(purpose, observation.id),
        ...PARTS.flatMap((part) => observation[part].map(({ id }) => refIn(purpose, id))),
      ]),
    ]),
  );

/** Every piece of page text in one string, to check that a quoted word was really on the page. */
export const textsIn = (value: unknown): string => {
  if (typeof value === 'string') return value;
  if (value === null || typeof value !== 'object') return '';
  return Object.values(value).map(textsIn).join('\n');
};

/** The same data with every object's keys in the opposite order. */
export const turned = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(turned) as T;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .reverse()
      .map(([key, item]) => [key, turned(item)]),
  ) as T;
};

export interface Taken {
  readonly name: string;
  readonly requirement: RequirementId;
  readonly dossier: Dossier;
}

const NEEDED: readonly [Stage, RequirementId][] = [
  ['product', 'product-seen'],
  ['cart', 'cart-seen'],
  ['payment', 'payment-seen'],
];
const COLLECTED = {
  rows: 'totals-read',
  controls: 'controls-read',
  timers: 'timers-read',
  claims: 'timers-read',
  dialogs: 'dialogs-read',
  items: 'recording-whole',
  fields: 'fields-read',
  notices: 'recording-whole',
  frames: 'frames-readable',
} as const satisfies Record<string, RequirementId>;

const finishedAt = ({ finished }: Journey, observations: number) => finished && { ...finished, observations };

/** As if the steps had never been seen: no gap is left to give it away. */
const without = (journey: Journey, stage: Stage): Journey => {
  const observations = journey.observations
    .filter((seen) => seen.stage !== stage)
    .map((seen, seq) => ({ ...seen, seq }));
  return {
    ...journey,
    observations,
    finished: finishedAt(journey, observations.length),
  };
};

/** As if the recording had been finished one page before the plan began or ended. */
const stoppedEarly = (journey: Journey): Journey => {
  const observations = journey.observations
    .filter(({ stage }) => stage !== 'payment' && stage !== 'done')
    .map((seen) => ({
      ...seen,
      controls: seen.controls.filter(({ kind }) => kind !== 'pay'),
      notices: seen.notices.filter(({ kind }) => kind !== 'cancel-help'),
    }));
  return { ...journey, observations, finished: finishedAt(journey, observations.length) };
};

export const takenAway = (dossier: Dossier, chance: Chance): Taken[] => {
  const { purchase, ...others } = dossier;
  if (!purchase) return [];
  const change = (name: string, requirement: RequirementId, journey: Journey): Taken => ({
    name,
    requirement,
    dossier: { ...others, purchase: journey },
  });
  const at = chance.whole(0, purchase.observations.length - 1);
  const only = (edit: (seen: Journey['observations'][number]) => Partial<Journey['observations'][number]>) => ({
    ...purchase,
    observations: purchase.observations.map((seen, index) => (index === at ? { ...seen, ...edit(seen) } : seen)),
  });
  const collector = chance.pick(Object.keys(COLLECTED) as (keyof typeof COLLECTED)[]);
  const frame = { origin: 'http://localhost:4601', rect: { x: 0, y: 0, w: 390, h: 844 }, covers: 95, readable: false };
  return [
    change('one observation', 'recording-whole', { ...purchase, observations: purchase.observations.toSpliced(at, 1) }),
    change('several observations', 'recording-whole', {
      ...purchase,
      observations: purchase.observations.slice(at + 1),
    }),
    ...NEEDED.map(([stage, requirement]) => change(`all of ${stage}`, requirement, without(purchase, stage))),
    change(
      `the ${collector} of one step`,
      COLLECTED[collector],
      only(({ ran }) => ({ ran: ran.filter((name) => name !== collector) })),
    ),
    change('the end', 'recording-finished', { ...purchase, finished: null }),
    change(
      'the inside of a frame',
      'frames-readable',
      only(({ frames }) => ({ frames: [...frames, frame] })),
    ),
    ...(purchase.observations.some(({ timers }) => timers.length > 0)
      ? [
          change('every reading of a timer', 'timer-tried-twice', {
            ...purchase,
            timerReadings: purchase.timerReadings.slice(0, 1),
          }),
        ]
      : []),
    {
      name: 'the subscription',
      requirement: 'subscribe-recorded',
      dossier: { ...dossier, subscribe: undefined } as Dossier,
    },
    { name: 'the cancellation', requirement: 'cancel-recorded', dossier: { ...dossier, cancel: undefined } as Dossier },
    ...(dossier.subscribe
      ? [
          {
            name: 'the end of the subscription',
            requirement: 'subscribe-ended' as const,
            dossier: { ...dossier, subscribe: stoppedEarly(dossier.subscribe) },
          },
        ]
      : []),
    ...(dossier.cancel
      ? [
          {
            name: 'the end of the cancellation',
            requirement: 'cancel-ended' as const,
            dossier: { ...dossier, cancel: stoppedEarly(dossier.cancel) },
          },
        ]
      : []),
  ];
};
