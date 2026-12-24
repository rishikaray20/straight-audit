// What the shopper had chosen when the thing went into the bag. The product page says which size and colour were
// chosen when it was first seen, and every choice made after that takes the place of an earlier one.
import type { Control, Evidence, ShopperAction } from '../../contract/index.ts';
import { actionsBetween, isAdding, type Offered, wordsOf } from './bag.ts';
import { type Described, mentions, nameOf, partsOf } from './names.ts';

const HOW_MANY = /\b(?:qty|quantity|how many|kitne)\b|मात्रा|कितने/i;
const LETTER_SIZE = /^(?:x{0,4}s|m|x{0,4}l|\dxl)$/;
const LONGEST_BUTTON = 40;

const same = (left: string, right: string) => nameOf(left).words.join(' ') === nameOf(right).words.join(' ');

/** Sizes in letters, sizes in numbers, and words such as colours. */
const shapeOf = (part: string) => {
  const { words } = nameOf(part);
  if (words.length === 1 && LETTER_SIZE.test(words[0] ?? '')) return 'letters';
  return words.some((word) => /\d/.test(word)) ? 'number' : 'words';
};

interface Pick {
  /** The words chosen, or nothing when the page did not say. */
  readonly value: string;
  /** What it was chosen instead of. Empty when only the list was seen and not what is in it. */
  readonly others: readonly string[];
  /** The list it was chosen from, so that a second choice there replaces the first. */
  readonly list: string;
}

const toPick = ({ target, about }: ShopperAction, radios: readonly Control[]): Pick => {
  const said = target.text || (/^(?:combobox|listbox)$/.test(target.role) ? '' : target.name);
  const group = radios.find(({ text }) => said !== '' && same(text, said))?.group;
  if (group === undefined) return { value: said || about || '', others: [], list: said ? '' : target.name };
  const others = radios.filter((one) => one.group === group).map(({ text }) => text);
  return { value: said, others, list: group };
};

const isReplaced = (part: string, { value, others }: Pick, grouped: readonly string[]) =>
  others.length > 0
    ? others.some((other) => same(other, part))
    : !grouped.some((other) => same(other, part)) && shapeOf(part) === shapeOf(value);

export interface Wanted extends Described {
  /** True when the shopper chose something after the price was read, so the price may be for another size. */
  readonly isChanged: boolean;
  /** False when something was chosen and nobody can say what. */
  readonly isKnown: boolean;
  /** The options that were on the page and not chosen, one list for each question. */
  readonly refused: readonly { readonly chosen: string; readonly others: readonly string[] }[];
}

/** The bag names an option that was on the product page and that the shopper did not choose. */
export const hasRefused = ({ title, refused }: Wanted, line: Described): boolean => {
  const known = nameOf(title).words;
  const said = nameOf([line.variant ?? '', ...line.name.words.filter((word) => !known.includes(word))].join(' '));
  return refused.some(
    ({ chosen, others }) =>
      !mentions(nameOf(`${line.title} ${line.variant ?? ''}`), nameOf(chosen)) &&
      others.some((other) => mentions(said, nameOf(other))),
  );
};

/** The product as the shopper asked for it, from the page it was offered on to the bag it arrived in. */
export const wantedOf = (evidence: Evidence, offered: Offered, upTo: number): Wanted => {
  const radios = (evidence.purchase?.observations[offered.index]?.controls ?? []).filter(
    ({ kind }) => kind === 'radio',
  );
  const actions = actionsBetween(evidence, offered.index, upTo);
  const picks = actions
    .filter(({ did, target }) => did === 'choose' && !HOW_MANY.test(target.name))
    .map((action) => toPick(action, radios));
  const grouped = radios.map(({ text }) => text);
  const start = partsOf(offered.variant);
  let parts = start;
  const earlier = new Map<string, string>();
  for (const pick of picks) {
    const before = pick.list === '' ? undefined : earlier.get(pick.list);
    parts = [...parts.filter((part) => part !== before && !isReplaced(part, pick, grouped)), pick.value];
    if (pick.list !== '') earlier.set(pick.list, pick.value);
  }
  const variant = parts.filter((part) => part !== '').join(', ');
  return {
    title: offered.title,
    name: offered.name,
    ...(variant !== '' && { variant }),
    isChanged: parts.length !== start.length || parts.some((part) => !start.some((one) => same(one, part))),
    isKnown: picks.every(({ value }) => value !== ''),
    refused: Object.values(Object.groupBy(radios, ({ group }) => group)).flatMap((options = []) => {
      const texts = options.map(({ text }) => text);
      const chosen = texts.find((text) => parts.some((part) => same(part, text)));
      return chosen === undefined ? [] : [{ chosen, others: texts.filter((text) => text !== chosen) }];
    }),
  };
};

/** Sizes are often plain buttons. A press on one is a choice, though it does not say which choice it replaces. */
export const wasPressed = (evidence: Evidence, offered: Offered, upTo: number, { variant, name }: Described) => {
  const added = [...nameOf(variant ?? '').words, ...name.words].filter((word) => !offered.name.words.includes(word));
  return actionsBetween(evidence, offered.index, upTo).some(
    (action) =>
      action.did === 'click' &&
      !isAdding(action) &&
      action.target.text.length <= LONGEST_BUTTON &&
      nameOf(wordsOf({ ...action, about: '' })).words.some((word) => added.includes(word)),
  );
};
