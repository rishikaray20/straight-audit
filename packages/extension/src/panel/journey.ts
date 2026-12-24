// The price so far, worked out from what is on the shelf while the recording goes on.
import { assess, type Dossier, type Observation, openPack } from '@straight-audit/core';
import { type JourneyStop, journeyStops } from '@straight-audit/ui';
import type { Outcome, Recording } from '../recording/state.ts';
import type { Shelf } from '../store/shelf.ts';

const NONE: readonly JourneyStop[] = [];

const stopsOf = (dossier: Dossier) => journeyStops(dossier, assess(dossier));

const soFar = ({ id, site, startedAt }: Recording, observations: Observation[]): Dossier => ({
  purchase: {
    ...{ schema: 1, id, purpose: 'purchase', site, startedAt },
    ...{ finished: null, observations, timerReadings: [] },
  },
  answers: [],
});

type Reads = Pick<Shelf, 'steps' | 'pack'>;

/** The stops to draw. They are worked out again only when something was added. */
export const createStops = (shelf: Reads) => {
  let known = '';
  let stops = NONE;
  const work = async (recording: Recording | null, outcome: Outcome | null) => {
    if (recording) return recording.count === 0 ? NONE : stopsOf(soFar(recording, await shelf.steps(recording.id)));
    const pack = outcome?.book ? await shelf.pack(outcome.book) : null;
    return pack ? stopsOf(openPack(pack).dossier) : NONE;
  };
  return async (recording: Recording | null, outcome: Outcome | null): Promise<readonly JourneyStop[]> => {
    const name = recording ? `${recording.id} ${recording.count}` : (outcome?.book ?? '');
    if (name === known) return stops;
    stops = await work(recording, outcome);
    known = name;
    return stops;
  };
};
