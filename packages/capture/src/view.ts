// Numbers observations and tells whether two of them show the same thing.
import type { Observation } from '@straight-audit/core';

const PART = /^o\d+(?=\.)/;

/** Gives an observation another place in the journey, with every id inside it. */
export const renumber = (observation: Observation, seq: number): Observation => {
  const own = `o${seq + 1}`;
  const move = (id: string) => id.replace(PART, own);
  const moved = <T extends { id: string }>(parts: readonly T[]): T[] =>
    parts.map((part) => ({ ...part, id: move(part.id) }));
  const dialogIds = new Set(observation.dialogs.map(({ id }) => id));
  return {
    ...observation,
    id: own,
    seq,
    rows: moved(observation.rows),
    // A group is either a dialog's id or a name, and only the id has to move with it.
    controls: moved(observation.controls).map((control) =>
      dialogIds.has(control.group) ? { ...control, group: move(control.group) } : control,
    ),
    timers: moved(observation.timers),
    claims: moved(observation.claims),
    dialogs: moved(observation.dialogs).map((dialog) => ({ ...dialog, controls: dialog.controls.map(move) })),
    items: moved(observation.items),
    fields: moved(observation.fields),
    notices: moved(observation.notices),
    actions: moved(observation.actions),
  };
};

/** A running clock inside a sentence: "Resend in 00:29", "ends in 2h 14m 03s". */
const RUNNING = /(?<!\d)\d+(?:\s*:\s*\d+)+|(?<!\d)\d+\s*(?:h|hrs?|hours?|m|mins?|minutes?|s|secs?|seconds?)\b/gi;
const still = (text: string): string => text.replace(RUNNING, '0');

/** What a person would call the same page. Sizes and places are left out: scrolling changes nothing. */
const viewOf = (observation: Observation): string => {
  const { path, stage, offer, items, fields, notices, ...parts } = renumber(observation, 0);
  return JSON.stringify([
    [path, stage, offer, items, fields, notices],
    parts.rows.map(({ rect, emphasis, ...row }) => row),
    parts.controls.map(({ rect, fontPx, contrast, inView, text, ...control }) => [still(text), control]),
    // A tick also changes who wrote the digits last, so a clock is known by its words alone.
    parts.timers.map(({ text }) => text.replace(/\d+/g, '0')),
    parts.claims.map(({ text, ...claim }) => [still(text), claim]),
    parts.dialogs.map(({ rect, controls, text, ...dialog }) => [still(text), dialog]),
    parts.frames.map(({ origin, readable }) => [origin, readable]),
  ]);
};

/** True when nothing worth storing has changed. */
export const sameView = (left: Observation, right: Observation): boolean => viewOf(left) === viewOf(right);
