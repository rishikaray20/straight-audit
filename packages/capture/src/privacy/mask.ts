// Replaces private text before any collector sees it, so no collector has to remember to.

import { asksAboutPerson } from '../page/asks.ts';
import { attributeOf, tagOf } from '../page/dom.ts';
import type { Page, Run } from '../page/walk.ts';
import { blockEchoes, lineEchoes } from './blocks.ts';
import { type Echo, type Piece, shapeEchoes, typedEchoes } from './echoes.ts';
import { type Needle, needlesOf, type TypedValues } from './needles.ts';

const MASK = '\u2022\u2022\u2022';

const maskPiece = (text: string, echoes: readonly Echo[]): string => {
  let out = '';
  let from = 0;
  for (const { start, end } of echoes.toSorted((left, right) => left.start - right.start)) {
    if (start >= from) out += text.slice(from, start) + MASK;
    from = Math.max(from, end);
  }
  return out + text.slice(from);
};

const NO_TEXT_TYPES = new Set(['checkbox', 'radio', 'submit', 'button', 'image', 'reset', 'hidden', 'file', 'range']);

export const typedIn = (element: Element): string => {
  if (tagOf(element) === 'select') return (element as HTMLSelectElement).selectedOptions[0]?.text ?? '';
  return 'value' in element && typeof element.value === 'string' ? element.value : (element.textContent ?? '');
};

const holdsTyping = ({ element, tag }: { element: Element; tag: string }) =>
  tag !== 'input' || !NO_TEXT_TYPES.has((attributeOf(element, 'type') ?? 'text').toLowerCase());

/** What the fields hold now. A browser fills some in without any typing, so listening is not enough. */
export const valuesNow = ({ spots }: Page): string[] => {
  const fields = [...spots.input.filter(holdsTyping), ...spots.field].map(({ element }) => element);
  return joinSingles(fields.filter(asksAboutPerson).map(typedIn));
};

/** A code typed into six boxes of one digit each is one value. */
const joinSingles = (values: readonly string[]): string[] => {
  const singles = values.filter((value) => value.length === 1).join('');
  return [...values.filter((value) => value.length > 1), singles].filter(Boolean);
};

export interface Privacy {
  readonly needles: readonly Needle[];
  /** For words that come from an attribute, the title or the address, not from the text of the page. */
  readonly scrub: (text: string) => string;
}

export const createPrivacy = (page: Page, typed: TypedValues): Privacy => {
  const needles = needlesOf(new Set([...typed, ...valuesNow(page)]));
  const scrub = (text: string) => {
    const pieces: Piece[] = [{ text }];
    const echoes = [...typedEchoes(pieces, needles), ...shapeEchoes(pieces), ...pieces.flatMap(lineEchoes)];
    return echoes.length === 0 ? text : maskPiece(text, echoes);
  };
  return { needles, scrub };
};

export const echoesOf = ({ runs }: Page, { needles }: Privacy): Echo<Run>[] => [
  ...typedEchoes(runs, needles),
  ...shapeEchoes(runs),
  ...blockEchoes(runs),
];

export const maskRuns = (page: Page, privacy: Privacy): void => {
  const byRun = Map.groupBy(echoesOf(page, privacy), ({ piece }) => piece);
  for (const [run, echoes] of byRun) run.text = maskPiece(run.text, echoes);
};
