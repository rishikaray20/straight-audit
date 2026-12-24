// What one more look at a page does to the recording. Nothing here waits or stores: it is given what is known
// and answers with what is known now.

import { renumber, sameView } from '@straight-audit/capture';
import {
  LIST_LIMIT,
  OBSERVATION_LIMIT,
  type Observation,
  observation as observationShape,
  type ShopperAction,
} from '@straight-audit/core';
import type { Deed } from '../messages/from-page.ts';
import type { PageSource } from '../messages/sender.ts';
import { agreedPath } from './address.ts';
import { frameToAsk } from './frame-question.ts';
import { mergeViews } from './merge.ts';
import { isAtPay } from './pay.ts';
import { readingsIn } from './readings.ts';
import type { Recording, View, Views } from './state.ts';

export interface Look {
  readonly source: PageSource;
  readonly nth: number;
  readonly observation: Observation;
  readonly at: string;
}

export interface Step {
  readonly recording: Recording;
  readonly views: Views;
  /** Present when there is something new to store. */
  readonly stored?: Observation;
}

/** The page's own word for its site and its time is not used. */
const stamp = ({ source, observation, at }: Look, visit: string): Observation => ({
  ...observation,
  ...{ at, visit, host: 'extension', site: source.origin },
  path: agreedPath(observation.path, source.address),
  actions: [],
});

/** A page asks for its orders before any frame in it exists. The frames of the page before it are gone then. */
export const newPage = ({ last }: Views): Views => ({ frames: [], last, early: [] });

const place = ({ frames, last, early }: Views, view: View): Views => {
  const { frame, document, observation } = view;
  if (frame !== 0) return { frames: [...frames.filter((other) => other.frame !== frame), view], last, early };
  const isFirstLook = !frames.some((other) => other.frame === 0 && other.document === document);
  return {
    // A frame can be quicker than the page around it, so one that has already reported stays.
    frames: [view, ...frames.filter((other) => other.frame !== 0)],
    last,
    early: isFirstLook ? observation.frames.map(({ origin }) => origin) : early,
  };
};

/** Gives what the shopper did its numbers in the observation that comes after it. */
export const numbered = (pending: readonly Deed[], seq: number): ShopperAction[] =>
  pending.slice(-LIST_LIMIT).map((deed, index) => ({ id: `o${seq + 1}.a${index + 1}`, ...deed }));

const askNext = (recording: Recording, merged: Observation, { early }: Views): Recording['ask'] => {
  // A question about the site itself comes first, and stays until it is answered.
  if (recording.ask?.about === 'site') return recording.ask;
  const origin = frameToAsk(merged, recording, early);
  return origin === null ? null : { origin, about: 'frame' };
};

/** A request that was sent away and is open again is news, however much the page looks as it did. */
const hasReturned = ({ pending }: Recording, { observation }: Look): boolean =>
  observation.dialogs.length > 0 && pending.some(({ did }) => did === 'dismiss');

/** What a page last showed is old once a request in it was closed. That page always looks again. */
export const afterClosing = (views: Views, { document }: PageSource): Views => ({
  ...views,
  frames: views.frames.map((view) => (view.document === document ? { ...view, isOld: true } : view)),
});

/** Another frame can look first. Put together with the old look, the request would seem to have come back. */
const waitsForPage = ({ frames }: Views, merged: Observation): boolean =>
  frames.some(
    ({ isOld, frame, origin }) => isOld && (frame === 0 || merged.frames.some((one) => one.origin === origin)),
  );

export const takeStep = (recording: Recording, before: Views, look: Look): Step => {
  const { frame, document, origin } = look.source;
  const view: View = { frame, document, origin, nth: look.nth, observation: stamp(look, recording.id), isOld: false };
  const views = place(before, view);
  const merged = mergeViews(views.frames);
  // A frame can be quicker than the page around it. Its look waits for that one.
  if (!merged) return { recording, views };
  const known: Recording = {
    ...recording,
    ...readingsIn(merged, views.frames[0]?.document ?? document, recording),
    ask: askNext(recording, merged, views),
    atPay: isAtPay(merged),
  };
  const isKnown = views.last && sameView(views.last, merged) && !hasReturned(recording, look);
  if (recording.count >= OBSERVATION_LIMIT || isKnown || waitsForPage(views, merged))
    return { recording: known, views };
  const { count, pending } = recording;
  const stored = observationShape.parse({ ...renumber(merged, count), actions: numbered(pending, count) });
  return {
    recording: { ...known, count: count + 1, pending: [], wanted: count },
    views: { ...views, last: stored },
    stored,
  };
};
