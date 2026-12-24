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

/** A request that is open again after it was closed has to be answered once more, however alike it looks. */
const isAskedAgain = ({ dialogs, actions }: Observation): boolean =>
  dialogs.length > 0 && actions.some(({ did }) => did === 'dismiss');

/**
 * The page that only says "it is over" asks nothing, and joining is recorded without one, because nobody pays.
 * Counting it on one side would make every way out look longer than the way in.
 */
export const countScreens = (observations: readonly Observation[]): number =>
  observations
    .filter(({ stage }) => stage !== 'done')
    .filter((seen, index, asked) => {
      const before = asked[index - 1];
      return !before || isAskedAgain(seen) || screenKey(before) !== screenKey(seen);
    }).length;

const fieldKey = ({ asks, label }: Field) => (asks === 'other' ? label.trim().toLowerCase() : asks);

/** Different things a shopper had to fill in, each counted once however often the form was seen. */
export const countRequired = (observations: readonly Observation[]): number =>
  new Set(
    observations.flatMap(({ fields }) => fields.filter(({ required }) => required).map((field) => fieldKey(field))),
  ).size;
