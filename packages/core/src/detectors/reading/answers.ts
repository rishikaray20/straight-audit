// Finds the "yes" and the "no" that answer one question, so that they can be compared.
import type { Control } from '../../contract/index.ts';
import { type Place, type Seen, seenIn } from './places.ts';

export interface Pair {
  readonly accept: Seen<Control>;
  readonly decline: Seen<Control>;
  /** A close button in view is another way to say no, though it is not the answer the page gave. */
  readonly hasClose: boolean;
}

export const areaOf = ({ part }: Seen<Control>) => part.rect.w * part.rect.h;

/** The easiest one to find: in view if any is, then the largest. The page is judged by its best answer. */
const easiest = (controls: readonly Seen<Control>[]) =>
  controls
    .filter((control) => areaOf(control) > 0)
    .toSorted((one, other) => Number(other.part.inView) - Number(one.part.inView) || areaOf(other) - areaOf(one))[0];

/** Two controls answer the same question when they share a group. Anything else is not comparable. */
export const pairsIn = (place: Place): Pair[] =>
  [...Map.groupBy(seenIn([place], 'controls'), ({ part }) => part.group).values()].flatMap((group) => {
    const ofKind = (kind: Control['kind']) => group.filter(({ part }) => part.kind === kind);
    const [accept, decline] = [easiest(ofKind('accept')), easiest(ofKind('decline'))];
    return accept && decline ? [{ accept, decline, hasClose: ofKind('close').some(({ part }) => part.inView) }] : [];
  });

/** Null when either answer lies over a picture. One contrast alone compares with nothing. */
export const contrastsOf = ({ accept, decline }: Pair) =>
  accept.part.contrast === null || decline.part.contrast === null
    ? null
    : { accept: accept.part.contrast, decline: decline.part.contrast };

/** Two answers over the page, and no telling which of them is the yes. What was not understood was not read. */
export const areAnswersClear = ({ observation }: Place): boolean =>
  observation.dialogs.every(({ blocking, controls }) => {
    const kinds = observation.controls.filter(({ id }) => controls.includes(id)).map(({ kind }) => kind);
    return !blocking || kinds.length !== 2 || kinds.some((kind) => kind !== 'other');
  });
