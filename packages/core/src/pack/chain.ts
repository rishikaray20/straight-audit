import type { ChainRecord, Payload, Sha256 } from '../contract/index.ts';
import { canonical } from './canonical.ts';

export const GENESIS = '0'.repeat(64);

export const linkHash = (seq: number, previous: string, payloadHash: string, sha256: Sha256) =>
  sha256(`${seq}\n${previous}\n${payloadHash}`);

export const buildChain = async (payloads: readonly Payload[], sha256: Sha256): Promise<ChainRecord[]> => {
  const records: ChainRecord[] = [];
  let previous = GENESIS;
  for (const [seq, payload] of payloads.entries()) {
    const payloadHash = await sha256(canonical(payload));
    const hash = await linkHash(seq, previous, payloadHash, sha256);
    records.push({ seq, previous, payloadHash, hash, payload });
    previous = hash;
  }
  return records;
};
