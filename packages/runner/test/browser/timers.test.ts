// The practice shop knows which of its countdowns are false. The experiments have to tell them apart from the
// outside, and a run repeated under the same clock has to give the same bytes.

import { buildPack, canonical } from '@straight-audit/core';
import { CASES, type LabCase, startLab } from '@straight-audit/lab';
import { describe, expect, test } from 'vitest';
import { labMeans, playInLab } from '../../bench/lab/play-case.ts';
import { sha256 } from '../../src/hash.ts';
import type { Clock } from '../../src/timers/clock.ts';
import { openTools } from './tools.ts';

const { browser, kit } = openTools();
const SLOW = { timeout: 60_000 };
const caseOf = (name: string): LabCase => {
  const one = CASES.find(({ id }) => id.endsWith(`/${name}`));
  if (!one) throw new Error(`no case ${name}`);
  return one;
};

const readingsOf = async (name: string) => {
  const run = labMeans({ browser: browser(), kit: kit() });
  const lab = await startLab(0, { now: run.clock.now });
  try {
    const { dossier } = await playInLab(run, lab, caseOf(name).journeys);
    return dossier.purchase?.timerReadings ?? [];
  } finally {
    await lab.close();
  }
};

/** When the shortest-worded countdown says it ends, under each condition, in whole seconds. */
const endsIn = async (name: string) => {
  const readings = await readingsOf(name);
  const timer = readings.map((reading) => reading.timer).sort((left, right) => left.length - right.length)[0];
  const ends = new Map(
    readings
      .filter((reading) => reading.timer === timer)
      .map(({ condition, seenAt, remainingMs }) => [condition, (Date.parse(seenAt) + (remainingMs ?? 0)) / 1000]),
  );
  const movedBy = (condition: 'fresh-profile' | 'reload') =>
    Math.abs((ends.get(condition) ?? 0) - (ends.get('first-visit') ?? 0));
  return { conditions: [...ends.keys()], fresh: movedBy('fresh-profile'), reload: movedBy('reload') };
};

describe('a countdown is tried in five ways', () => {
  test('one end for everyone stays where it is', SLOW, async () => {
    const { conditions, fresh, reload } = await endsIn('sale-ends-once-for-everyone');
    expect(conditions).toEqual(['first-visit', 'fresh-profile', 'reload', 'clock-forward', 'past-zero']);
    expect(Math.max(fresh, reload)).toBeLessThan(5);
  });
  test('one that restarts on a reload moves each time', SLOW, async () => {
    const { fresh, reload } = await endsIn('timer-restarts-on-reload');
    expect(fresh).toBeGreaterThan(60);
    expect(reload - fresh).toBeGreaterThan(60);
  });
});

/** Time stands still for the browser and the shop, so nothing in a pack depends on how fast the machine is. */
const stillClock = (): Clock => {
  let now = Date.parse('2026-12-01T06:30:00.000Z');
  return {
    now: () => now,
    dress: (context, shiftMs) => context.clock.setFixedTime(now + shiftMs),
    skip: (context, ms) => context.clock.setFixedTime(now + ms),
    async pass(ms, open) {
      now += ms;
      if (open) await open.clock.setFixedTime(now);
    },
  };
};

test('the same journey at the same time gives the same bytes', SLOW, async () => {
  const run = labMeans({ browser: browser(), kit: kit(), clock: stillClock() });
  const lab = await startLab(0, { now: run.clock.now });
  const packed = async () => {
    const { dossier } = await playInLab(run, lab, caseOf('platform-fee-at-payment').journeys);
    const stages = dossier.purchase?.observations.map(({ stage }) => stage);
    // One look for each page, and one for each choice: the colour, the size, and the way to pay.
    expect(stages).toEqual(['product', 'product', 'product', 'cart', 'address', 'payment', 'payment']);
    return canonical(await buildPack({ dossier, shots: [], version: '0' }, sha256));
  };
  try {
    const first = await packed();
    expect(await packed()).toBe(first);
  } finally {
    await lab.close();
  }
});
