import {
  type Assessment,
  type Dossier,
  type Journey,
  PACK_FORMAT,
  type PackData,
  type Payload,
  packData,
  type Sha256,
  type Shot,
  TOOL_NAME,
  type VerifyProblem,
  type VerifyResult,
} from '../contract/index.ts';
import { assess } from '../detectors/index.ts';
import { canonical } from './canonical.ts';
import { buildChain, GENESIS } from './chain.ts';

export { canonical } from './canonical.ts';

interface PackInput {
  readonly dossier: Dossier;
  readonly shots: readonly Shot[];
  readonly version: string;
}

const journeysOf = ({ purchase, subscribe, cancel }: Dossier): Journey[] =>
  [purchase, subscribe, cancel].filter((journey) => journey !== undefined);

const headOf = ({ id, purpose, site, startedAt, finished, observations, timerReadings }: Journey) => ({
  id,
  purpose,
  site,
  startedAt,
  ...(finished && { finishedAt: finished.at }),
  observations: finished?.observations ?? observations.length,
  readings: timerReadings.length,
});

const payloadsOf = (dossier: Dossier, assessment: Assessment, version: string): Payload[] => [
  { kind: 'start', tool: TOOL_NAME, version, journeys: journeysOf(dossier).map(headOf) },
  ...journeysOf(dossier).flatMap((journey): Payload[] => [
    ...journey.observations.map((observation): Payload => ({ kind: 'observation', journey: journey.id, observation })),
    ...journey.timerReadings.map((reading): Payload => ({ kind: 'reading', journey: journey.id, reading })),
  ]),
  ...dossier.answers.map((answer): Payload => ({ kind: 'answer', answer })),
  { kind: 'assessment', assessment },
];

export const buildPack = async ({ dossier, shots, version }: PackInput, sha256: Sha256): Promise<PackData> => {
  const records = await buildChain(payloadsOf(dossier, assess(dossier), version), sha256);
  return { format: PACK_FORMAT, schema: 1, records, shots: [...shots], seal: records.at(-1)?.hash ?? GENESIS };
};

type Start = Extract<Payload, { kind: 'start' }>;

const restore = (head: Start['journeys'][number], payloads: readonly Payload[]): Journey => ({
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

const chainProblems = async (pack: PackData, sha256: Sha256): Promise<VerifyProblem[]> => {
  const fresh = await buildChain(
    pack.records.map(({ payload }) => payload),
    sha256,
  );
  const problems: VerifyProblem[] = [];
  for (const [index, wanted] of fresh.entries()) {
    const actual = pack.records[index];
    if (actual?.payloadHash !== wanted.payloadHash) problems.push({ kind: 'payload-changed', at: `record ${index}` });
    else if (canonical(actual) !== canonical(wanted)) problems.push({ kind: 'chain-broken', at: `record ${index}` });
  }
  if (fresh.at(-1)?.hash !== pack.seal) problems.push({ kind: 'seal-differs', at: 'seal' });
  return problems;
};

const parsePack = (text: string): PackData | null => {
  try {
    return packData.parse(JSON.parse(text));
  } catch {
    return null;
  }
};

/** Recomputes the chain and runs the detectors again. Both have to agree with what the file says. */
export const verifyPack = async (text: string, sha256: Sha256): Promise<VerifyResult> => {
  const pack = parsePack(text);
  if (!pack) return { ok: false, seal: null, problems: [{ kind: 'unreadable', at: 'file' }] };
  const problems = await chainProblems(pack, sha256);
  if (canonical(pack) !== text) problems.push({ kind: 'not-canonical', at: 'file' });
  const { dossier, assessment } = openPack(pack);
  if (canonical(assess(dossier)) !== canonical(assessment))
    problems.push({ kind: 'findings-differ', at: 'assessment' });
  return { ok: problems.length === 0, seal: pack.seal, problems };
};
