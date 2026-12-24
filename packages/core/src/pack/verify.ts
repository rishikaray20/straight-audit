import {
  type Assessment,
  type Dossier,
  journeysOf,
  type PackData,
  type Payload,
  packData,
  type Sha256,
  type VerifyProblem,
  type VerifyResult,
} from '../contract/index.ts';
import { assess } from '../detectors/index.ts';
import { canonical } from './canonical.ts';
import { GENESIS, linkHash } from './chain.ts';
import { openPack, payloadsOf, picturesOf } from './journeys.ts';

type Kind = VerifyProblem['kind'];
const problem = (kind: Kind, at: string): VerifyProblem => ({ kind, at });

/**
 * Each record is checked against what it says itself and against the one before, not against a chain worked
 * out from the start. One changed record is then one problem, not one for every record after it.
 */
const chainProblems = async ({ records, seal }: PackData, sha256: Sha256): Promise<VerifyProblem[]> => {
  const problems: VerifyProblem[] = [];
  let previous = GENESIS;
  for (const [index, record] of records.entries()) {
    const at = `record ${index}`;
    if (record.seq !== index) problems.push(problem('wrong-order', at));
    if ((await sha256(canonical(record.payload))) !== record.payloadHash) problems.push(problem('payload-changed', at));
    const link = await linkHash(record.seq, record.previous, record.payloadHash, sha256);
    if (record.previous !== previous || record.hash !== link) problems.push(problem('chain-broken', at));
    previous = record.hash;
  }
  return seal === previous ? problems : [...problems, problem('seal-differs', 'seal')];
};

const versionOf = ([first]: readonly Payload[]) => (first?.kind === 'start' ? first.version : '');

/** What a record is about. Putting the journeys back together moves these and never copies them. */
const bodyOf = (payload: Payload): unknown => {
  if (payload.kind === 'observation') return payload.observation;
  if (payload.kind === 'reading') return payload.reading;
  if (payload.kind === 'answer') return payload.answer;
  return payload.kind === 'assessment' ? payload.assessment : canonical(payload);
};

/**
 * Writes the journeys out again from what was read. A record of a journey nobody announced, a second start, an
 * observation among the answers or a count that is wrong all come out differently.
 */
const orderProblems = ({ records }: PackData, dossier: Dossier, assessment: Assessment | null): VerifyProblem[] => {
  const payloads = records.map(({ payload }) => payload);
  if (!assessment) return [problem('wrong-order', 'assessment')];
  const wanted = payloadsOf(dossier, assessment, versionOf(payloads));
  const index = payloads.findIndex((payload, position) => {
    const other = wanted[position];
    return !other || bodyOf(payload) !== bodyOf(other);
  });
  if (index >= 0) return [problem('wrong-order', `record ${index}`)];
  const isOver = journeysOf(dossier).some(
    ({ finished, observations }) => finished !== null && observations.length > finished.observations,
  );
  return isOver ? [problem('wrong-order', 'start')] : [];
};

const pictureProblems = async ({ shots }: PackData, dossier: Dossier, sha256: Sha256): Promise<VerifyProblem[]> => {
  const named = picturesOf(dossier);
  const missing = named
    .filter(({ id }) => !shots.some((shot) => shot.id === id))
    .map(({ id }) => problem('picture-missing', id));
  const ids = [...new Set(named.map(({ id }) => id))].filter((id) => shots.some((shot) => shot.id === id));
  const changed: VerifyProblem[] = [];
  for (const [index, { id, webp }] of shots.entries()) {
    const hash = await sha256(webp);
    // A picture out of its place, twice, or named by no record was put there after the file was made.
    const isWanted = ids[index] === id && named.every((picture) => picture.id !== id || picture.hash === hash);
    if (!isWanted) changed.push(problem('picture-changed', id));
  }
  return [...missing, ...changed];
};

/** Canonical text cannot be written for half a character, so that also makes a file unreadable. */
const parsePack = (text: string): { readonly pack: PackData; readonly again: string } | null => {
  try {
    const pack = packData.parse(JSON.parse(text));
    return { pack, again: canonical(pack) };
  } catch {
    return null;
  }
};

/**
 * A changed record can point to something that is gone. A number is then worked out from nothing, and there is
 * no way to write it. Findings that cannot be made again are not the ones in the file.
 */
const isFoundAgain = (dossier: Dossier, assessment: Assessment | null): boolean => {
  try {
    return canonical(assess(dossier)) === canonical(assessment);
  } catch {
    return false;
  }
};

/** Recomputes the chain and runs the detectors again. Both have to agree with what the file says. */
export const verifyPack = async (text: string, sha256: Sha256): Promise<VerifyResult> => {
  const parsed = parsePack(text);
  if (!parsed) return { ok: false, seal: null, problems: [problem('unreadable', 'file')] };
  const { pack, again } = parsed;
  const { dossier, assessment } = openPack(pack);
  const problems = [
    ...(again === text ? [] : [problem('not-canonical', 'file')]),
    ...(await chainProblems(pack, sha256)),
    ...orderProblems(pack, dossier, assessment),
    ...(await pictureProblems(pack, dossier, sha256)),
    ...(isFoundAgain(dossier, assessment) ? [] : [problem('findings-differ', 'assessment')]),
  ];
  return { ok: problems.length === 0, seal: pack.seal, problems };
};
