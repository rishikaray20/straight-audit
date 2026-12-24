// Plays the merchant's journeys one after the other in one browser profile, as one shopper would, and writes
// down what was seen.
import type { AuditConfig, ReplayScript, Sha256, Shot } from '@straight-audit/core';
import { createBook, type Kept } from '../replay/book.ts';
import type { Paint } from '../replay/picture.ts';
import { type AtPhoneCode, play, type Stop } from '../replay/play.ts';
import { BARE, type Recording, watchTab } from '../replay/watcher.ts';
import { type Clock, stamp } from '../timers/clock.ts';
import { type Means, startVisit, type Visit } from './visit.ts';

export interface Recorded {
  readonly script: ReplayScript;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly kept: readonly Kept[];
  readonly shots: readonly Shot[];
  readonly stop: Stop | null;
}

export interface RecordParts {
  readonly visit: Visit;
  readonly name: string;
  readonly config: AuditConfig;
  readonly clock: Clock;
  readonly atPhoneCode: AtPhoneCode;
  readonly wait: Means['wait'];
  readonly sha256: Sha256;
  readonly recording: Recording;
}

const PAUSE_MS = 800;

export const recordScript = async (parts: RecordParts, script: ReplayScript): Promise<Recorded> => {
  const { visit, name, config, clock, atPhoneCode, wait, sha256, recording } = parts;
  const now = () => stamp(clock.now() + visit.shift());
  const startedAt = now();
  const book = createBook(script.purpose, sha256);
  const watcher = watchTab({ tab: visit.tab, visit: name, now, recording, book });
  const player = {
    ...{ tab: visit.tab, watcher, guest: config.guest, site: script.site, atPhoneCode },
    pause: () => wait(config.pauseMs ?? PAUSE_MS),
  };
  const stop = await play(player, script.steps);
  return {
    ...{ script, startedAt, stop, kept: book.kept(), shots: book.shots() },
    finishedAt: stop ? null : now(),
  };
};

/** Origins and pictures belong to the record. The look alone is enough for an experiment. */
export const fullRecording = ({ tab }: Visit, paint: Paint): Recording => ({
  origins: tab.origins,
  picture: (typed) => tab.picture(paint, typed),
});

export { BARE, startVisit };
