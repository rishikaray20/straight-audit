// A plan that can only be ended by speaking or writing to a person. The recording cannot go further than this.
import type { Observation } from '../../contract/index.ts';
import { type Place, type Seen, seenIn } from './places.ts';

const BY_CONTACT =
  /\b(?:call|phone|ring|write to|e-?mail|visit|contact|(?:speak|talk|chat) (?:to|with))\b|फोन|फ़ोन|कॉल|संपर्क|ईमेल/i;

type Told = Seen<Pick<Observation['notices'][number], 'text' | 'origin'>>;

/** A request to talk first, with no way to turn it down, is an instruction too. */
const isOnlyWay = ({ observation, part }: Seen<Observation['dialogs'][number]>) =>
  part.blocking &&
  observation.ran.includes('controls') &&
  !observation.controls.some(({ id, kind }) => part.controls.includes(id) && (kind === 'decline' || kind === 'close'));

export const contactNotices = (cancel: readonly Place[]): Told[] => [
  ...seenIn(cancel, 'notices').filter(({ part }) => part.kind === 'cancel-help' && BY_CONTACT.test(part.text)),
  ...seenIn(cancel, 'dialogs').filter((seen) => BY_CONTACT.test(seen.part.text) && isOnlyWay(seen)),
];
