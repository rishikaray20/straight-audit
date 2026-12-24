// The whole run: every journey played and recorded, every countdown tried again, and one dossier out of it.
import type { AuditConfig, Dossier, Journey, ReplayScript, Sha256, Shot } from '@straight-audit/core';
import { bind } from '../replay/book.ts';
import type { Stop } from '../replay/play.ts';
import { BARE, type Recording } from '../replay/watcher.ts';
import { stamp } from '../timers/clock.ts';
import { type Follow, type Shopper, stillToPass, timedPages, tryPage } from '../timers/experiments.ts';
import { earlierReadings, numbered } from '../timers/history.ts';
import type { Draft } from '../timers/reading.ts';
import { openPainter } from './painter.ts';
import { fullRecording, type Recorded, recordScript } from './record.ts';
import { type Means, startVisit, type Visit } from './visit.ts';

export interface Job {
  readonly config: AuditConfig;
  readonly scripts: readonly ReplayScript[];
  /** The journeys in packs of earlier days. */
  readonly history: readonly (readonly Journey[])[];
}

export interface Halt extends Stop {
  readonly purpose: Journey['purpose'];
  readonly script: ReplayScript;
}
export interface Audit {
  readonly dossier: Dossier;
  readonly shots: readonly Shot[];
  /** The journeys that were not played to their end. */
  readonly halts: readonly Halt[];
}

export interface Run extends Means {
  readonly sha256: Sha256;
  /** How a visit is recorded. Tests that need no pictures say so here. */
  readonly recordingOf: (visit: Visit, painted: Recording) => Recording;
}

const shopperAt = ({
  run,
  visit,
  name,
  guest,
}: {
  run: Run;
  visit: Visit;
  name: string;
  guest: AuditConfig['guest'];
}): Shopper => {
  const now = () => run.clock.now();
  return {
    async look() {
      await visit.tab.settle();
      const at = stamp(now() + visit.shift());
      const input = { seq: 0, visit: name, at, typed: Object.values(guest), touched: [], actions: [] };
      return visit.tab.look(input).then(
        ({ seen }) => seen,
        () => null,
      );
    },
    reload: visit.tab.reload,
    skip: visit.skip,
    pass: visit.pass,
    shift: visit.shift,
    now,
    leave: visit.close,
  };
};

/** Another person who does the same up to one page. Null when the shop led them somewhere else. */
const followerOf =
  (run: Run, config: AuditConfig, script: ReplayScript, nextName: () => string): Follow =>
  async (played, shiftMs) => {
    const visit = await startVisit(run, config, shiftMs);
    const name = nextName();
    const parts = { ...run, visit, name, config, recording: BARE };
    const { stop } = await recordScript(parts, { ...script, steps: script.steps.slice(0, played) });
    if (stop === null) return shopperAt({ run, visit, name, guest: config.guest });
    await visit.close();
    return null;
  };

const readTimers = async (run: Run, { config, history }: Job, recorded: Recorded, nextName: () => string) => {
  const { script, kept } = recorded;
  const follow = followerOf(run, config, script, nextName);
  const drafts: Draft[] = [];
  for (const page of timedPages(kept)) {
    const pass = (since: readonly Draft[]) => run.clock.pass(stillToPass(since, run.clock.now()), null);
    drafts.push(...(await tryPage(page, follow, pass)));
  }
  const earlier = earlierReadings(history, {
    site: config.name ?? script.site,
    purpose: script.purpose,
    today: drafts,
  });
  return numbered([...drafts, ...earlier]);
};

const recordAll = async (run: Run, { config, scripts }: Job): Promise<Recorded[]> => {
  const [visit, painter] = await Promise.all([startVisit(run, config), openPainter(run.browser, run.kit.painter)]);
  try {
    const recording = run.recordingOf(visit, fullRecording(visit, painter.paint));
    const recorded: Recorded[] = [];
    for (const script of scripts) {
      recorded.push(await recordScript({ ...run, visit, name: 'v1', config, recording }, script));
    }
    return recorded;
  } finally {
    await Promise.all([visit.close(), painter.close()]);
  }
};

const idOf = ({ script, startedAt }: Recorded) => `j${startedAt.replace(/\D/g, '')}-${script.purpose}`;

export const runAudit = async (run: Run, job: Job): Promise<Audit> => {
  const recorded = await recordAll(run, job);
  let visits = 1;
  const nextName = () => {
    visits += 1;
    return `v${visits}`;
  };
  const journeys: Partial<Record<Journey['purpose'], Journey>> = {};
  for (const one of recorded) {
    const { script, startedAt, finishedAt, kept } = one;
    const readings = await readTimers(run, job, one, nextName);
    const cover = {
      id: idOf(one),
      purpose: script.purpose,
      site: job.config.name ?? script.site,
      startedAt,
      finishedAt,
    };
    journeys[script.purpose] = bind(cover, kept, readings);
  }
  return {
    dossier: { ...journeys, answers: [] },
    shots: recorded.flatMap(({ shots }) => shots),
    halts: recorded.flatMap(({ script, stop }) => (stop ? [{ ...stop, purpose: script.purpose, script }] : [])),
  };
};
