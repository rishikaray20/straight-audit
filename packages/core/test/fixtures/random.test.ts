import { expect, test } from 'vitest';
import { journey, PURPOSES } from '../../src/index.ts';
import { HOSTILE, PICTURES, randomAudit, seeded } from './random.ts';
import { sha256 } from './sha256.ts';

const audits = Array.from({ length: 200 }, (_, seed) => randomAudit(seed));

test('generated journeys fit the contract', () => {
  for (const { dossier } of audits)
    for (const purpose of PURPOSES) if (dossier[purpose]) expect(journey.parse(dossier[purpose])).toBeDefined();
});

test('the same seed gives the same audit, and other seeds give others', () => {
  expect(audits.slice(0, 20)).toEqual(Array.from({ length: 20 }, (_, seed) => randomAudit(seed)));
  expect(new Set(audits.map((audit) => JSON.stringify(audit))).size).toBe(audits.length);
});

test('they hold every journey, pictures, timers and text that tries to break out', () => {
  const text = JSON.stringify(audits);
  for (const purpose of PURPOSES) expect(audits.some(({ dossier }) => dossier[purpose])).toBe(true);
  for (const part of HOSTILE) expect(text).toContain(JSON.stringify(part).slice(1, -1));
  expect(audits.some(({ shots }) => shots.length > 0)).toBe(true);
  expect(audits.some(({ dossier }) => (dossier.purchase?.timerReadings.length ?? 0) > 1)).toBe(true);
});

test('each picture has the hash it says', async () => {
  for (const { webp, hash } of PICTURES) expect(await sha256(webp)).toBe(hash);
});

test('chance is spread over the whole range', () => {
  const { whole } = seeded(7);
  const drawn = new Set(Array.from({ length: 500 }, () => whole(3, 9)));
  expect([...drawn].sort()).toEqual([3, 4, 5, 6, 7, 8, 9]);
});
