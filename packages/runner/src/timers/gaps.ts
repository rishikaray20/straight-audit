// How long to let pass between two looks at a countdown, so that a false one has the time to show itself.
import type { Draft } from './reading.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/** The smallest unit it shows. Until that much has passed, nothing on the page has to move. */
const stepOf = ({ text }: Pick<Draft, 'text'>): number => {
  if (/\p{N}\s*:\s*\p{N}|\p{N}\s*(?:s\b|sec|सेक)/iu.test(text)) return SECOND;
  if (/\p{N}\s*(?:m\b|min|मिनट)/iu.test(text)) return MINUTE;
  return HOUR;
};

/** The detectors allow five seconds of delay and one display step. This is just beyond both. */
const ALLOWED_MS = 6 * SECOND;
const LONGEST_WAIT_MS = 70 * SECOND;

/** Null when no wait of a reasonable length would show anything. */
export const waitAfter = (draft: Draft): number | null => {
  const needed = ALLOWED_MS + stepOf(draft);
  return needed <= LONGEST_WAIT_MS ? needed : null;
};

const LATER_MS = 10 * MINUTE;

/** How far ahead the second visitor's clock is set. Never so far that a real deadline would have passed. */
export const shiftAfter = (draft: Draft): number =>
  Math.floor(Math.min((draft.remainingMs ?? 0) / 2, Math.max(LATER_MS, 2 * stepOf(draft)) + ALLOWED_MS));

export const SIX_HOURS = 6 * HOUR;
/** Two seconds after the end, so that a page that looks once a second has looked. */
export const pastEnd = (draft: Draft): number => (draft.remainingMs ?? 0) + 2 * SECOND;

export const realTimeOf = ({ seenAt, shiftMs }: Draft): number => Date.parse(seenAt) - shiftMs;
