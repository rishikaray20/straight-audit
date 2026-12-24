// The notebook of one journey: what was seen, in order, with what was done in between.
import { sameView } from '@straight-audit/capture';
import {
  type Journey,
  journey,
  OBSERVATION_LIMIT,
  type Observation,
  type Sha256,
  type ShopperAction,
  type Shot,
  type TimerReading,
} from '@straight-audit/core';
import type { Picture } from './picture.ts';

export interface Kept {
  readonly observation: Observation;
  /** How many steps had been played when it was seen. */
  readonly played: number;
}

export interface Book {
  readonly seq: () => number;
  readonly pending: () => readonly ShopperAction[];
  readonly note: (action: Omit<ShopperAction, 'id' | 'at'>, at: string) => void;
  /** False when it shows nothing new, or when the book is full. */
  readonly isNews: (seen: Observation) => boolean;
  readonly keep: (seen: Observation, picture: Picture | null, played: number) => Promise<void>;
  readonly kept: () => readonly Kept[];
  readonly shots: () => readonly Shot[];
  readonly isFull: () => boolean;
}

export const createBook = (purpose: Journey['purpose'], sha256: Sha256): Book => {
  const kept: Kept[] = [];
  const shots: Shot[] = [];
  let pending: ShopperAction[] = [];
  const isFull = () => kept.length >= OBSERVATION_LIMIT;
  return {
    seq: () => kept.length,
    pending: () => pending,
    note(action, at) {
      pending.push({ ...action, id: `o${kept.length + 1}.a${pending.length + 1}`, at });
    },
    isNews(seen) {
      const last = kept.at(-1);
      return !isFull() && (last === undefined || !sameView(last.observation, seen));
    },
    async keep(seen, picture, played) {
      pending = [];
      if (!picture) {
        kept.push({ observation: seen, played });
        return;
      }
      const { webp, w, h, areas, scale } = picture;
      const id = `s${shots.length + 1}`;
      const shot = { id, hash: await sha256(webp), w, h, scale, painted: [...areas] };
      shots.push({ id: purpose === 'purchase' ? id : `${purpose}:${id}`, webp });
      kept.push({ observation: { ...seen, shot }, played });
    },
    kept: () => kept,
    shots: () => shots,
    isFull,
  };
};

export interface Cover {
  readonly id: string;
  readonly purpose: Journey['purpose'];
  readonly site: string;
  readonly startedAt: string;
  /** Null when the script was not played to its end. Nothing on it is then called Straight. */
  readonly finishedAt: string | null;
}

export const bind = (
  { finishedAt, ...cover }: Cover,
  kept: readonly Kept[],
  timerReadings: readonly TimerReading[],
): Journey =>
  journey.parse({
    schema: 1,
    ...cover,
    finished: finishedAt === null ? null : { at: finishedAt, observations: kept.length },
    observations: kept.map(({ observation }) => observation),
    timerReadings,
  });
