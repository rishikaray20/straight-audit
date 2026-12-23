import type { Control, Observation, ShopperAction } from '../contract/index.ts';
import { type Saying, saying, speaksOf, type Thing } from './thing.ts';
import { likeness, type Phrase, plain } from './words.ts';

const word = (pattern: string) => new RegExp(`(?<![^ ])(?:${pattern.normalize('NFKC')})(?![^ ])`, 'u');

const ADDS = word(
  'add|buy|get|yes|include|select|choose|opt|tip|donate|gift|jodo|jodein|daalo|dalein|haan|kharidein|' +
    'जोड़ें|डालें|खरीदें|हाँ|हां',
);
const ADDS_TO_BAG = word(
  'add(?: \\S+){0,3} (?:bag|cart|basket)|add|buy(?: it)? now|buy|order now|shop now|kharidein|खरीदें|' +
    '(?:bag|cart|बैग|कार्ट) (?:mein|में) (?:dalein|daalo|jodein|डालें|जोड़ें)',
);
/** Leaving, refusing, reading about something or going on is never a way of asking for it. */
const NOT_ADDING = word(
  'remove|delete|no|not|without|skip|close|cancel|later|don t|hatao|hatayein|nahi|nahin|what|why|how|details?|info|' +
    'know more|learn more|view|see|terms|continue(?! with)|proceed|next|checkout|place order|pay|save|deliver here|हटाएं|नहीं',
);
const CHOICE_ROLES: ReadonlySet<string> = new Set(['radio', 'checkbox', 'option', 'switch', 'menuitemradio']);

/** An action that could be a way of asking for something, with the words it was aimed at. */
interface Request {
  /** A radio, a box or a list entry. Picking one is a choice whatever the page calls it. */
  readonly isChoice: boolean;
  readonly isAdding: boolean;
  readonly isLink: boolean;
  readonly isForBag: boolean;
  readonly said: readonly Saying[];
}

/** What the shopper asked for between the last step without a thing and the step that has it. */
export interface Asked {
  readonly requests: readonly Request[];
  readonly ticked: readonly (Pick<Control, 'amount'> & { readonly said: Saying })[];
}

/** The page's own decline button may say anything, so its kind is asked before its words. */
const refusalsIn = (controls: readonly Control[]): ReadonlySet<string> =>
  new Set(controls.flatMap(({ kind, text }) => (kind === 'decline' || kind === 'close' ? [text] : [])));

const toRequest = ({ did, target, about = '' }: ShopperAction, refusals: ReadonlySet<string>): Request[] => {
  const isChoice = did === 'choose' || (did === 'click' && CHOICE_ROLES.has(target.role));
  const words = plain(`${target.text} ${target.name}`);
  const isRefused = target.text !== '' && refusals.has(target.text);
  if (isRefused || (!isChoice && (did !== 'click' || NOT_ADDING.test(words)))) return [];
  const said = [target.text, target.name, about].filter((text) => text !== '').map(saying);
  const isForBag = did === 'click' && ADDS_TO_BAG.test(words);
  return [{ isChoice, isAdding: ADDS.test(words), isLink: target.role === 'link', isForBag, said }];
};

export const askedIn = (observations: readonly Observation[]): Asked => {
  const controls = observations.flatMap((seen) => seen.controls);
  const refusals = refusalsIn(controls);
  return {
    requests: observations.flatMap(({ actions }) => actions.flatMap((action) => toRequest(action, refusals))),
    ticked: controls
      .filter(({ kind, checked, touched }) => (kind === 'checkbox' || kind === 'radio') && checked && touched)
      .map(({ text, amount }) => ({ said: saying(text), ...(amount !== undefined && { amount }) })),
  };
};

/** Goods and tips are named by the button that adds them. A charge is only chosen by a choice or a clear "add". */
const couldAskFor = ({ role }: Thing, { isChoice, isAdding, isLink }: Request): boolean =>
  isChoice || isAdding || ((role === 'item' || role === 'tip') && !isLink);

/** True when the shopper asked for this thing by name, or ticked the box for it. */
export const wasAskedFor = (thing: Thing, { requests, ticked }: Asked): boolean =>
  ticked.some(({ said, amount = thing.amount }) => amount === thing.amount && speaksOf(said, thing)) ||
  requests.some((request) => couldAskFor(thing, request) && request.said.some((said) => speaksOf(said, thing)));

/** How often something was put in the bag, whatever it was. */
export const countAdded = ({ requests }: Asked): number => requests.filter(({ isForBag }) => isForBag).length;

/**
 * The goods that are the product itself. Among lines that share its words the closest wins, so a "kurta
 * care kit" is not taken for the kurta. Two lines that are equally close, such as two sizes, both are.
 */
export const linesOfProduct = <T extends Phrase>(title: Phrase, goods: readonly T[]): readonly T[] => {
  const closest = goods.reduce((most, line) => Math.max(most, likeness(line, title)), 0);
  return closest === 0 ? [] : goods.filter((line) => likeness(line, title) === closest);
};
