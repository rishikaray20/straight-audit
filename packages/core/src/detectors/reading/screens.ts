// What a shopper would call one screen. A recording can hold several observations of the same screen, because
// it stores one each time a price or a control changes.
import type { Field, Observation } from '../../contract/index.ts';

const ANSWERS = new Set(['accept', 'decline', 'next', 'pay']);

const screenKey = ({ path, stage, title, dialogs, controls }: Observation) =>
  JSON.stringify([
    path,
    stage,
    title,
    dialogs.map(({ key }) => key),
    controls.filter(({ kind }) => ANSWERS.has(kind)).map(({ text }) => text),
  ]);

export const countScreens = (observations: readonly Observation[]): number =>
  observations.filter((seen, index) => {
    const before = observations[index - 1];
    return !before || screenKey(before) !== screenKey(seen);
  }).length;

const fieldKey = ({ asks, label }: Field) => (asks === 'other' ? label.trim().toLowerCase() : asks);

/** Different things a shopper had to fill in, each counted once however often the form was seen. */
export const countRequired = (observations: readonly Observation[]): number =>
  new Set(
    observations.flatMap(({ fields }) => fields.filter(({ required }) => required).map((field) => fieldKey(field))),
  ).size;
