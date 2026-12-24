// Who added each part, asked in two ways. The replay uses the browser's own memory first. The extension only has
// capture's hook, so the same journey is assessed a second time with the hook's answers alone.
import type { Dossier, Journey, Observation, Origin, TimerReading } from '@straight-audit/core';
import { PURPOSES } from '@straight-audit/core';
import type { Recording } from '../../src/replay/watcher.ts';

const LISTS = ['rows', 'controls', 'timers', 'claims', 'dialogs', 'items', 'fields', 'notices'] as const;
type Part = { readonly id: string; readonly origin: Origin };
const partsOf = (seen: Observation): readonly Part[] => LISTS.flatMap((list) => seen[list] as readonly Part[]);

type ByPart = ReadonlyMap<string, Origin>;

export interface HookNotes {
  /** Records with the browser's answers, and keeps what the hook had said. */
  readonly over: (recording: Recording) => Recording;
  readonly dossier: (dossier: Dossier) => Dossier;
}

const withHook = <T extends Part>(parts: readonly T[], hook: ByPart): T[] =>
  parts.map((part) => ({ ...part, origin: hook.get(part.id) ?? part.origin }));

const observationWith = (seen: Observation, hook: ByPart): Observation => ({
  ...seen,
  rows: withHook(seen.rows, hook),
  controls: withHook(seen.controls, hook),
  timers: withHook(seen.timers, hook),
  claims: withHook(seen.claims, hook),
  dialogs: withHook(seen.dialogs, hook),
  items: withHook(seen.items, hook),
  fields: withHook(seen.fields, hook),
  notices: withHook(seen.notices, hook),
});

/** Later visits only ever ask the hook, so a first reading takes the answer of the step it was read at. */
const readingWith = (reading: TimerReading, observations: readonly Observation[]): TimerReading => {
  const timers = observations.filter(({ path }) => path === reading.path).flatMap((seen) => seen.timers);
  const same = timers.find(({ text }) => text === reading.text);
  return reading.condition === 'first-visit' && same ? { ...reading, origin: same.origin } : reading;
};

export const noteHook = (): HookNotes => {
  // One list for each journey, in the order they were played. Each begins with step 0.
  const journeys: Map<string, Origin>[] = [];
  const journeyWith = (journey: Journey, hook: ByPart): Journey => {
    const observations = journey.observations.map((seen) => observationWith(seen, hook));
    return {
      ...journey,
      observations,
      timerReadings: journey.timerReadings.map((reading) => readingWith(reading, observations)),
    };
  };
  return {
    over: (recording) => ({
      ...recording,
      origins(look, typed) {
        if (look.seen.seq === 0) journeys.push(new Map());
        const notes = journeys.at(-1);
        for (const { id, origin } of partsOf(look.seen)) notes?.set(id, origin);
        return recording.origins(look, typed);
      },
    }),
    dossier(dossier) {
      const played = PURPOSES.map((purpose) => dossier[purpose])
        .filter((journey) => journey !== undefined)
        .sort((left, right) => left.startedAt.localeCompare(right.startedAt));
      const changed = played.map((journey, index) => [
        journey.purpose,
        journeyWith(journey, journeys[index] ?? new Map()),
      ]);
      return { ...dossier, ...Object.fromEntries(changed) };
    },
  };
};
