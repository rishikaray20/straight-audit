// Takes the pictures, one at a time and only of the newest observation. An older one is no longer on the
// screen, so its picture would show something else.

import { measured } from '../messages/to-page.ts';
import type { Turns } from '../messages/turns.ts';
import { type FrameMeasure, placeAll } from '../pictures/place.ts';
import { type Camera, type Picture, takePicture } from '../pictures/take.ts';
import type { Recording, View } from '../recording/state.ts';
import type { Host } from './host.ts';

/** The browser allows two pictures a second. */
const GAP_MS = 550;

export interface Photographer {
  /** Takes the picture that is wanted, if there is one. */
  readonly start: () => void;
  /** Answers when there is nothing left to take. */
  readonly idle: () => Promise<void>;
}

const measureAll = async ({ pages }: Host, tab: number, frames: readonly View[]) => {
  const looked = await Promise.all(
    frames.map(async ({ frame, nth, origin }) => {
      const answer: unknown = await pages.send(tab, { do: 'measure' }, frame).catch(() => null);
      if (!answer) return null;
      const one = measured.parse(answer);
      return one.still && one.nth === nth ? { frame, origin, measured: one } : null;
    }),
  );
  const page = looked.find((one) => one?.frame === 0);
  const inside = looked.filter((one): one is FrameMeasure & { frame: number } => one !== null && one.frame !== 0);
  // A frame that did not answer stays covered whole. Without the page itself there is nothing to go by.
  return page ? placeAll(page.measured, inside) : null;
};

const createPause = ({ wait }: Host, clock: () => number) => {
  let last = Number.NEGATIVE_INFINITY;
  return async () => {
    const left = last + GAP_MS - clock();
    if (left > 0) await wait(left);
    last = clock();
  };
};

type Wanted = Recording & { readonly wanted: number };

export const createPhotographer = (
  host: Host,
  turns: Turns,
  onError: (error: unknown) => Promise<void>,
): Photographer => {
  const { session, shelf, pages, paint, sha256 } = host;
  const pause = createPause(host, () => performance.now());
  let running: Promise<void> | undefined;

  const next = async (): Promise<Wanted | null> => {
    const recording = await session.read('recording');
    return recording && recording.wanted !== null && !recording.needsClick ? (recording as Wanted) : null;
  };

  const shoot = async ({ tab }: Wanted) => {
    const frames = (await session.read('views'))?.frames ?? [];
    await Promise.all(frames.map(({ frame }) => pages.send(tab, { do: 'look' }, frame).catch(() => null)));
    const camera: Camera = {
      measure: () => measureAll(host, tab, frames),
      capture: () => pages.capture(tab),
      ...{ paint, pause },
    };
    return takePicture(camera);
  };

  /** The recording may have moved on, or ended, while the picture was taken. */
  const settle = (wanted: Wanted, taken: Picture | 'refused' | 'gone') =>
    turns(async () => {
      const recording = await session.read('recording');
      if (recording?.id !== wanted.id) return;
      if (taken === 'refused') return session.write({ recording: { ...recording, needsClick: true } });
      if (taken !== 'gone') {
        const { webp, w, h, scale, painted } = taken;
        const shot = { id: `s${wanted.wanted + 1}`, hash: await sha256(webp), w, h, scale, painted };
        await shelf.keepShot(wanted.id, wanted.wanted, shot, webp);
      }
      const isStill = recording.wanted === wanted.wanted;
      await session.write({ recording: { ...recording, wanted: isStill ? null : recording.wanted } });
    });

  const run = async () => {
    for (let wanted = await next(); wanted; wanted = await next()) {
      const taken = await shoot(wanted).catch((): 'gone' => 'gone');
      await settle(wanted, taken);
    }
  };

  const start = () => {
    running ??= run()
      .catch(onError)
      .finally(() => {
        running = undefined;
      });
  };
  return {
    start,
    idle: async () => {
      start();
      await running;
    },
  };
};
