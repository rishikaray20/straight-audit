// The properties that must always hold. P1 to P4 live here; P5 to P8 need a browser and live with their hosts.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { sayCheck, sayFinding } from '../../src/copy/index.ts';
import {
  assess,
  buildPack,
  canonical,
  DETECTORS,
  type Dossier,
  evidenceOf,
  type Finding,
  formatRupees,
  journey,
  ledger,
  openPack,
  PATTERNS,
  type PriceRow,
  readLedger,
  remeasure,
  verifyPack,
} from '../../src/index.ts';
import { offer, planOf, productTimer, purchaseWith, reading } from '../detectors/helpers.ts';
import { refsIn, takenAway, textsIn, turned } from '../fixtures/audits.ts';
import { awkwardBill, besideIt, ordinaryBill, wrongBill } from '../fixtures/bills.ts';
import { demoJourney, makeJourney, makeObservation } from '../fixtures/index.ts';
import { randomAudit, seeded } from '../fixtures/random.ts';
import { sha256 } from '../fixtures/sha256.ts';

describe('P1 conservation', () => {
  const at = (rows: readonly PriceRow[]) => makeJourney([{ ...makeObservation(0, 'payment'), rows: [...rows] }]);
  const page = fc.oneof(
    { weight: 2, arbitrary: ordinaryBill.map(({ rows }) => ({ rows, isOrdinary: true })) },
    { weight: 1, arbitrary: wrongBill.map(({ rows }) => ({ rows, isOrdinary: false })) },
    { weight: 1, arbitrary: awkwardBill.map(({ rows }) => ({ rows, isOrdinary: false })) },
    fc.tuple(ordinaryBill, awkwardBill).map(([bill, other]) => ({ rows: besideIt(bill, other), isOrdinary: true })),
  );

  test('on 10,000 bills, rows plus the remainder equal the total shown, to the paisa', {
    timeout: 60_000,
  }, async () => {
    await fc.assert(
      fc.property(page, ({ rows, isOrdinary }) => {
        const { steps } = ledger.parse(readLedger(at(rows)));
        for (const reading of steps.flatMap(({ readings }) => readings)) {
          const sum = reading.rows.reduce((acc, row) => acc + row.sign * row.amount, 0);
          expect(sum + reading.remainder).toBe(reading.total);
        }
        if (isOrdinary) expect(steps).toMatchObject([{ state: 'balanced', readings: [{ remainder: 0, changes: 0 }] }]);
      }),
      { numRuns: 10_000 },
    );
  });
});

const seeds = fc.integer({ min: 0, max: 0x7fffffff });
const audits = seeds.map(randomAudit);
/** The number of runs bounds the work. The clock does not: a busy machine may take a while over it. */
const PATIENT = 120_000;

describe('P2 no silent clean', () => {
  test(
    'nothing can be taken away from an audit so that a pattern looks clean',
    async () => {
      const honest = purchaseWith(
        { product: { offer, timers: [productTimer] } },
        {
          timerReadings: [
            reading('t1', 'first-visit', { left: 600 }),
            reading('t2', 'fresh-profile', { after: 60, left: 540 }),
          ],
        },
      );
      const plan = [{ stage: 'subscribe' as const }];
      const clean: Dossier = {
        purchase: honest,
        subscribe: planOf('subscribe', plan),
        cancel: planOf('cancel', [{}]),
        answers: [],
      };
      const cleared = assess(clean).sections.filter(({ verdict }) => verdict === 'straight');
      expect(cleared).toHaveLength(PATTERNS.length - 3);
      await fc.assert(
        fc.property(
          fc.oneof(
            fc.constant(clean),
            audits.map(({ dossier }) => dossier),
          ),
          seeds,
          (dossier, seed) => {
            for (const { name, requirement, dossier: less } of takenAway(dossier, seeded(seed))) {
              const needing = DETECTORS.filter(({ requires }) => requires.includes(requirement)).map(
                ({ pattern }) => pattern,
              );
              const sections = assess(less).sections.filter(({ pattern }) => needing.includes(pattern));
              expect(
                sections.filter(({ verdict }) => verdict === 'straight'),
                name,
              ).toEqual([]);
              for (const { verdict, missing } of sections)
                if (verdict === 'loose-end') expect(missing, name).not.toEqual([]);
            }
          },
        ),
        { numRuns: 150 },
      );
    },
    PATIENT,
  );
});

/** What must be true of one finding, given only the journeys that were read back out of the pack. */
const isGrounded = ({ records, at, measures, words, ...finding }: Finding, dossier: Dossier) => {
  const known = refsIn(dossier);
  const page = textsIn(dossier);
  const evidence = evidenceOf(dossier);
  const refs = [...records, at, ...measures.flatMap(({ from }) => from)];
  expect(refs.filter((ref) => !known.has(ref))).toEqual([]);
  expect(measures.map((measure) => remeasure(measure, evidence))).toEqual(measures.map(({ value }) => value));
  // A number that is not a measure can only be one the page itself showed.
  expect(Object.values(words).filter((word) => /\d/.test(word) && !page.includes(word))).toEqual([]);
  const sentences =
    sayFinding({ records, at, measures, words, ...finding }) + sayCheck({ records, at, measures, words, ...finding });
  expect(sentences).not.toMatch(/\{\w+\}/);
};

describe('P3 grounded', () => {
  test(
    'every finding points at records in the pack, and every number in it can be worked out from them again',
    async () => {
      const seen = new Set<string>();
      await fc.assert(
        fc.asyncProperty(audits, async (audit) => {
          const pack = await buildPack({ ...audit, version: '0.1.0' }, sha256);
          const { dossier, assessment } = openPack(JSON.parse(canonical(pack)));
          for (const finding of assessment?.findings ?? []) {
            seen.add(finding.say);
            isGrounded(finding, dossier);
          }
        }),
        { numRuns: 250 },
      );
      // Not many kinds of finding left out, or the property would say little.
      expect(seen.size).toBeGreaterThan(18);
    },
    PATIENT,
  );
});

describe('P4 deterministic', () => {
  test(
    'the same audit gives the same bytes, whatever order its keys and pictures came in',
    async () => {
      await fc.assert(
        fc.asyncProperty(audits, async (audit) => {
          const text = canonical(await buildPack({ ...audit, version: '0.1.0' }, sha256));
          const again = { dossier: turned(audit.dossier), shots: audit.shots.toReversed(), version: '0.1.0' };
          expect(canonical(await buildPack(again, sha256))).toBe(text);
          expect(await verifyPack(text, sha256)).toMatchObject({ ok: true, problems: [] });
        }),
        { numRuns: 150 },
      );
    },
    PATIENT,
  );
  test(
    'a change to any byte of a larger pack is caught',
    async () => {
      const texts = await Promise.all(
        [3, 11, 42].map(async (seed) => canonical(await buildPack({ ...randomAudit(seed), version: '0.1.0' }, sha256))),
      );
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom(...texts.map((text) => Buffer.from(text, 'utf8'))),
          fc.nat(),
          fc.integer({ min: 1, max: 255 }),
          async (bytes, where, flip) => {
            const index = where % bytes.length;
            const changed = Buffer.from(bytes);
            changed[index] = (bytes[index] ?? 0) ^ flip;
            expect((await verifyPack(changed.toString('utf8'), sha256)).ok).toBe(false);
          },
        ),
        { numRuns: 500 },
      );
    },
    PATIENT,
  );
});

test('the demo journey tells the story in the design', () => {
  const purchase = journey.parse(demoJourney());
  const { findings, ledger } = assess({ purchase, answers: [] });
  expect([ledger?.first, ledger?.last].map((amount) => amount && formatRupees(amount))).toEqual(['₹1,299', '₹1,427']);
  expect(findings.map(({ words }) => words.label)).toContain('Platform fee');
});

test.todo('P5 private: canary values typed into every field never leave the page (capture)');
test.todo('P6 silent: the extension makes no network requests (extension)');
test.todo('P7 invisible: recording changes nothing on the page (capture)');
test.todo('P8 never pays: the runner refuses every pay control (runner)');
