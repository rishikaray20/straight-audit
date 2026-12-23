// On the page after a form, what was typed is no longer in memory, but the shop shows it again:
// "Deliver to Asha Rao, 12 MG Road". The words that announce it are known, so what follows them is hidden.
import { isElement, parentOf, tagOf } from '../page/dom.ts';
import { hasRun, type Run } from '../page/walk.ts';
import type { Echo } from './echoes.ts';

/** Announces a person or an address. What follows may run over several lines. */
const ADDRESS =
  /^\s*(?:(?:deliver(?:y|ed|ing)?|ship(?:ped|ping)?|bill(?:ed|ing)?|send(?:ing)?|sent|code sent|otp sent)\s(?:[a-z]+\s){0,2}?to\b|(?:your |saved |selected )?(?:delivery|shipping|billing|home)\s+address(?:es)?|address(?=\s*:?\s*$)|contact(?: details| info(?:rmation)?| number)?(?=\s*:?\s*$)|(?:logged|signed) in as|ordering (?:as|for)|\u0921\u093f\u0932\u0940\u0935\u0930\u0940 \u0915\u093e \u092a\u0924\u093e|\u092a\u0924\u093e(?=\s*:?\s*$))/i;
/** Announces one value. */
const DETAIL =
  /^\s*(?:(?:full |your |customer |first |last )?name|(?:phone|mobile)(?: number| no\.?)?|e-?mail(?: id| address)?|\u0928\u093e\u092e)\s*(?::|$)/i;
const GREETING =
  /^\s*(?:hi|hello|hey|welcome(?: back)?|namaste|\u0928\u092e\u0938\u094d\u0924\u0947)[\s,]+(?!to\b|guest\b)/i;
const PRICE = /\u20b9|\brs\.?\s*\d|\binr\b/i;
const FORM = 'input:not([type=radio]):not([type=checkbox]):not([type=hidden]):not([type=submit]), select, textarea';
const PRESSABLE = new Set(['a', 'button', 'summary']);

const LONGEST = 10;
const GREETING_WORDS = 5;

const isPressable = (run: Run) => PRESSABLE.has(tagOf(run.parent));
const isHeading = (run: Run) => /^h[1-6]$|^t?head$|^th$/.test(tagOf(run.parent));

const restOf = (run: Run, from: number): Echo<Run>[] => {
  const start = from + run.text.slice(from).search(/\S|$/);
  const price = run.text.slice(start).search(PRICE);
  const end = price < 0 ? run.text.length : start + price;
  return /[\p{L}\p{N}]/u.test(run.text.slice(start, end)) ? [{ piece: run, start, end }] : [];
};

/** The smallest element that holds both the announcement and what comes after it. */
const sharedBox = (run: Run, next: Run): Element | null => {
  let box: Element | null = run.parent;
  for (let up = 0; box && up < 5; up += 1) {
    if (hasRun(box, next)) return box;
    box = parentOf(box);
  }
  return null;
};

const hasForm = (box: Element) => isElement(box.querySelector(FORM));

const following = (runs: readonly Run[], run: Run, most: number): Echo<Run>[] => {
  const next = runs[run.index + 1];
  const box = next ? sharedBox(run, next) : null;
  if (!box || hasForm(box)) return [];
  const found: Echo<Run>[] = [];
  for (const later of runs.slice(run.index + 1, run.index + 1 + most)) {
    if (!hasRun(box, later) || isHeading(later) || PRICE.test(later.text) || ADDRESS.test(later.text)) break;
    if (!isPressable(later)) found.push({ piece: later, start: 0, end: later.text.length });
  }
  return found;
};

const announcedBy = (runs: readonly Run[], run: Run): Echo<Run>[] => {
  const address = ADDRESS.exec(run.text);
  if (address) return [...restOf(run, address[0].length), ...following(runs, run, LONGEST)];
  const detail = DETAIL.exec(run.text);
  if (detail) {
    const rest = restOf(run, detail[0].length);
    return rest.length > 0 ? rest : following(runs, run, 1);
  }
  const greeting = GREETING.exec(run.text);
  if (!greeting || run.text.trim().split(/\s+/).length > GREETING_WORDS) return [];
  return restOf(run, greeting[0].length);
};

export const blockEchoes = (runs: readonly Run[]): Echo<Run>[] => runs.flatMap((run) => announcedBy(runs, run));
