// Journeys are stored once, as a run of records. This writes them out in one fixed order and reads them back.
import {
  type Assessment,
  type Dossier,
  type Journey,
  type PackData,
  type Payload,
  PURPOSES,
  refIn,
  TOOL_NAME,
} from '../contract/index.ts';

type Start = Extract<Payload, { kind: 'start' }>;
type Head = Start['journeys'][number];

export const journeysOf = (dossier: Dossier): Journey[] =>
  PURPOSES.map((purpose) => dossier[purpose]).filter((journey) => journey !== undefined);

const headOf = ({ id, purpose, site, startedAt, finished, observations, timerReadings }: Journey): Head => ({
  id,
  purpose,
  site,
  startedAt,
  ...(finished && { finishedAt: finished.at }),
  observations: finished?.observations ?? observations.length,
  readings: timerReadings.length,
});

export const payloadsOf = (dossier: Dossier, assessment: Assessment, version: string): Payload[] => [
  { kind: 'start', tool: TOOL_NAME, version, journeys: journeysOf(dossier).map(headOf) },
  ...journeysOf(dossier).flatMap((journey): Payload[] => [
    ...journey.observations.map((observation): Payload => ({ kind: 'observation', journey: journey.id, observation })),
    ...journey.timerReadings.map((reading): Payload => ({ kind: 'reading', journey: journey.id, reading })),
  ]),
  ...dossier.answers.map((answer): Payload => ({ kind: 'answer', answer })),
  { kind: 'assessment', assessment },
];

const restore = (head: Head, payloads: readonly Payload[]): Journey => ({
  schema: 1,
  id: head.id,
  purpose: head.purpose as Journey['purpose'],
  site: head.site,
  startedAt: head.startedAt,
  finished: head.finishedAt ? { at: head.finishedAt, observations: head.observations } : null,
  observations: payloads.flatMap((item) =>
    item.kind === 'observation' && item.journey === head.id ? [item.observation] : [],
  ),
  timerReadings: payloads.flatMap((item) =>
    item.kind === 'reading' && item.journey === head.id ? [item.reading] : [],
  ),
});

export interface OpenPack {
  readonly dossier: Dossier;
  readonly assessment: Assessment | null;
}

/** Puts the journeys back together from the records, which are the only place they are stored. */
export const openPack = (pack: PackData): OpenPack => {
  const payloads = pack.records.map(({ payload }) => payload);
  const start = payloads.find((item) => item.kind === 'start');
  const journeys = (start?.journeys ?? []).map((head) => restore(head, payloads));
  const answers = payloads.flatMap((item) => (item.kind === 'answer' ? [item.answer] : []));
  const byPurpose = Object.fromEntries(journeys.map((journey) => [journey.purpose, journey]));
  return {
    dossier: { ...byPurpose, answers },
    assessment: payloads.find((item) => item.kind === 'assessment')?.assessment ?? null,
  };
};

/** Every picture an observation names, in the order of the records, with the hash it should have. */
export const picturesOf = (dossier: Dossier): { readonly id: string; readonly hash: string }[] =>
  journeysOf(dossier).flatMap(({ purpose, observations }) =>
    observations.flatMap(({ shot }) => (shot ? [{ id: refIn(purpose, shot.id), hash: shot.hash }] : [])),
  );
