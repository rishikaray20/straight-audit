// The evidence pack: a chain of records, the pictures they name, and one final seal.
import { assessment } from './assessment.ts';
import { answer, hash, observation, timerReading } from './journey.ts';
import { exactly, type Infer, integer, list, matching, object, optional, tagged, text } from './schema.ts';

/** Host functions are passed in: Node, a page and a worker each have their own. Text is hashed as UTF-8. */
export type Sha256 = (text: string) => Promise<string>;

export const TOOL_NAME = 'straight-audit';
export const PACK_FORMAT = 'straight-audit-pack';

const journeyHead = object({
  id: text(64),
  purpose: text(20),
  site: text(200),
  startedAt: text(30),
  finishedAt: optional(text(30)),
  observations: integer(),
  readings: integer(),
});

const payloads = {
  start: object({ kind: exactly('start'), tool: text(40), version: text(40), journeys: list(journeyHead, 3) }),
  observation: object({ kind: exactly('observation'), journey: text(64), observation }),
  reading: object({ kind: exactly('reading'), journey: text(64), reading: timerReading }),
  answer: object({ kind: exactly('answer'), answer }),
  assessment: object({ kind: exactly('assessment'), assessment }),
};
export const payload = tagged('kind', payloads);
export type Payload = Infer<typeof payload>;

const chainRecord = object({ seq: integer(), previous: hash(), payloadHash: hash(), hash: hash(), payload });
export type ChainRecord = Infer<typeof chainRecord>;

export const SHOT_LIMIT = 3_000_000;
const shot = object({
  id: matching(/^(?:(?:subscribe|cancel):)?s\d+$/, 'a picture id'),
  /** Base64 WebP. `hash` in the observation is taken over exactly this text. */
  webp: matching(/^[A-Za-z0-9+/]+={0,2}$/, 'base64'),
});
export type Shot = Infer<typeof shot>;

export const packData = object({
  format: exactly(PACK_FORMAT),
  schema: exactly(1),
  records: list(chainRecord, 1000),
  shots: list(shot, 200),
  /** The hash of the last record. Store it somewhere else and later edits can be shown. */
  seal: hash(),
});
export type PackData = Infer<typeof packData>;

export const PROBLEMS = [
  'unreadable',
  'not-canonical',
  'wrong-order',
  'payload-changed',
  'chain-broken',
  'seal-differs',
  'picture-changed',
  'picture-missing',
  'findings-differ',
  'page-changed',
] as const;
export interface VerifyProblem {
  readonly kind: (typeof PROBLEMS)[number];
  readonly at: string;
}
export interface VerifyResult {
  readonly ok: boolean;
  readonly seal: string | null;
  readonly problems: readonly VerifyProblem[];
}
