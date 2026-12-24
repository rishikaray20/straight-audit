// Which audit a new recording belongs to, and what it adds to it.
import type { Answer, Dossier, Journey, Observation, TimerReading } from '@straight-audit/core';
import { addVisit, areKnown } from '../recording/readings.ts';
import { isShort, purposeOf } from './purpose.ts';

/** An audit on the shelf, opened. */
export interface Earlier {
  readonly id: string;
  readonly site: string;
  readonly dossier: Dossier;
}

export interface Recorded {
  readonly id: string;
  readonly site: string;
  readonly startedAt: string;
  readonly finishedAt: string;
  /** How many were stored. More than there are means that some were lost. */
  readonly count: number;
  readonly observations: Observation[];
  readonly readings: readonly TimerReading[];
}

export interface Audit {
  readonly id: string;
  readonly site: string;
  readonly at: string;
  readonly dossier: Dossier;
}

const journeyOf = (recorded: Recorded, earlier: readonly TimerReading[]): Journey => ({
  schema: 1,
  id: recorded.id,
  purpose: purposeOf(recorded.observations),
  site: recorded.site,
  startedAt: recorded.startedAt,
  finished: { at: recorded.finishedAt, observations: recorded.count },
  observations: recorded.observations,
  timerReadings: addVisit(earlier, recorded.readings),
});

const NO_ANSWERS: readonly Answer[] = [];

/** A second look at a page with a countdown is worth keeping, even when it was no journey. */
const secondLook = (recorded: Recorded, latest: Earlier | undefined): Audit | null => {
  const seen = latest?.dossier.purchase;
  if (!latest || !seen || !areKnown(seen.timerReadings, recorded.readings)) return null;
  const purchase = { ...seen, timerReadings: addVisit(seen.timerReadings, recorded.readings) };
  return { id: latest.id, site: latest.site, at: recorded.startedAt, dossier: { ...latest.dossier, purchase } };
};

/**
 * A recording joins the latest audit of its shop when that one has no journey of its kind yet, so a purchase,
 * a subscription and a cancellation end up in one pack. Otherwise it starts an audit of its own, which takes
 * over the countdowns that were read on earlier visits. Nothing comes of a trip that was too short.
 */
export const placeRecording = (recorded: Recorded, shelf: readonly Earlier[]): Audit | null => {
  const [latest] = shelf.filter(({ site }) => site === recorded.site);
  if (isShort(recorded.observations)) return secondLook(recorded, latest);
  const purpose = purposeOf(recorded.observations);
  const at = recorded.startedAt;
  if (latest && !latest.dossier[purpose])
    return { id: latest.id, site: latest.site, at, dossier: { ...latest.dossier, [purpose]: journeyOf(recorded, []) } };
  const journey = journeyOf(recorded, latest?.dossier[purpose]?.timerReadings ?? []);
  return { id: recorded.id, site: recorded.site, at, dossier: { [purpose]: journey, answers: NO_ANSWERS } };
};
