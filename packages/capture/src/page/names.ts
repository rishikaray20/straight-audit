// The words that belong to an element: what a person sees on it, or hears when it has no words of its own.
import { attributeOf, documentOf, inputLabelsOf, parentOf, tagOf, textContentOf } from './dom.ts';
import { clean } from './text.ts';
import { hasRun, type Page, type Run, type Spot } from './walk.ts';

export interface Names {
  /** Visible words inside an element, joined in reading order. */
  readonly textIn: (spot: Pick<Spot, 'element' | 'from'>) => string;
  /** Every word inside, seen or not, or its description. Cheap, for passing over what does not matter. */
  readonly rawIn: (spot: Spot) => string;
  /** The accessible name: a label, the words on it, or a description for screen readers. */
  readonly nameOf: (spot: Spot) => string;
  /** The label that can be seen, for a field or a box that is itself drawn by the style sheet. */
  readonly labelOf: (spot: Spot) => Spot | undefined;
}

interface Source {
  readonly page: Page;
  readonly labels: ReadonlyMap<Element, Spot>;
  readonly scrub: (text: string) => string;
  readonly isSeen: (run: Run) => boolean;
}
type Place = Pick<Spot, 'element' | 'from'>;

const MOST_RUNS = 80;
/** Twice what an observation keeps of any name. */
const LONGEST_NAME = 600;

const runsIn = ({ page }: Source, { element, from }: Place): Run[] => {
  const inside: Run[] = [];
  for (let index = from; index < page.runs.length && inside.length < MOST_RUNS; index += 1) {
    const run = page.runs[index];
    if (!run || !hasRun(element, run)) break;
    inside.push(run);
  }
  return inside;
};

/** Words only a screen reader gets are used when there are no others, as on a close icon. */
const textIn = (source: Source, place: Place): string => {
  const inside = runsIn(source, place);
  const seen = inside.filter(source.isSeen);
  const words = (seen.length > 0 ? seen : inside).map(({ text }) => text.slice(0, LONGEST_NAME));
  return clean(words.join(' ')).slice(0, LONGEST_NAME);
};

const attribute = ({ scrub }: Source, element: Element, name: string): string =>
  clean(scrub(attributeOf(element, name) ?? '')).slice(0, LONGEST_NAME);

const pointedTo = ({ scrub }: Source, element: Element): string => {
  const ids = attributeOf(element, 'aria-labelledby')?.split(/\s+/) ?? [];
  const doc = documentOf(element);
  const texts = ids.flatMap((id) => doc?.getElementById(id) ?? []).map((other) => textContentOf(other) ?? '');
  return clean(scrub(texts.join(' '))).slice(0, LONGEST_NAME);
};

const labelOf = ({ page, labels }: Source, { element, tag }: Spot): Spot | undefined => {
  const [first] = tag === 'input' ? (inputLabelsOf(element as HTMLInputElement) ?? []) : [];
  const direct = first && labels.get(first);
  if (direct) return direct;
  for (let up = parentOf(element); up; up = parentOf(up)) if (labels.has(up)) return labels.get(up);
  const id = attributeOf(element, 'id');
  return id ? page.spots.label.find((spot) => attributeOf(spot.element, 'for') === id) : undefined;
};

const pictureName = (source: Source, element: Element): string => {
  const picture = element.querySelector('img[alt], svg[aria-label], [role="img"][aria-label]');
  return picture ? attribute(source, picture, 'alt') || attribute(source, picture, 'aria-label') : '';
};

/** A bare "x" or "+" says less than the description that comes with it. */
const ownWords = (source: Source, spot: Spot): string => {
  if (spot.tag === 'select') return attribute(source, spot.element, 'aria-label');
  const isButton = isInput(spot, /^(?:submit|button|reset)$/);
  const words = textIn(source, spot) || (isButton ? attribute(source, spot.element, 'value') : '');
  return /\p{L}\p{L}/u.test(words) ? words : attribute(source, spot.element, 'aria-label') || words;
};

const nameOf = (source: Source, spot: Spot): string => {
  const { element, tag } = spot;
  const label = tag === 'button' || tag === 'a' ? undefined : labelOf(source, spot);
  return (
    pointedTo(source, element) ||
    (label && textIn(source, label)) ||
    ownWords(source, spot) ||
    attribute(source, element, 'title') ||
    attribute(source, element, 'placeholder') ||
    pictureName(source, element)
  );
};

export const createNames = (page: Page, scrub: Source['scrub'], isSeen: Source['isSeen']): Names => {
  const source = { page, scrub, isSeen, labels: new Map(page.spots.label.map((spot) => [spot.element, spot])) };
  return {
    textIn: (place) => textIn(source, place),
    rawIn: (spot) => {
      const words = runsIn(source, spot).map(({ text }) => text.slice(0, LONGEST_NAME));
      return clean(words.join(' ')) || attribute(source, spot.element, 'aria-label');
    },
    nameOf: (spot) => nameOf(source, spot),
    labelOf: (spot) => labelOf(source, spot),
  };
};

export const isInput = (spot: Spot, types: RegExp): boolean =>
  tagOf(spot.element) === 'input' && types.test((attributeOf(spot.element, 'type') ?? 'text').toLowerCase());
