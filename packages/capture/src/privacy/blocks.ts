// On the page after a form, what was typed is no longer in memory, but the shop shows it again:
// "Deliver to Asha Rao, 12 MG Road". The words that announce it are known, so what follows them is hidden.
import { isElement, parentOf, tagOf } from '../page/dom.ts';
import { hasRun, type Run } from '../page/walk.ts';
import type { Echo, Piece } from './echoes.ts';

/** Announces a person or an address. What follows may run over several lines. */
const ADDRESS =
  /^\s*(?:(?:deliver(?:y|ed|ing)?|ship(?:ped|ping)?|bill(?:ed|ing)?|send(?:ing)?|sent|code sent|otp sent)\s(?:[a-z]+\s){0,2}?to\b|(?:your |saved |selected )?(?:delivery|shipping|billing|home)\s+address(?:es)?|address(?=\s*:?\s*$)|contact(?: details| info(?:rmation)?| number)?(?=\s*:?\s*$)|(?:logged|signed) in as|ordering (?:as|for)|\u0921\u093f\u0932\u0940\u0935\u0930\u0940 \u0915\u093e \u092a\u0924\u093e|\u092a\u0924\u093e(?=\s*:?\s*$))/i;
/** "Select a delivery address" stands over saved ones. On a button the same words lead to another page. */
const CHOOSES =
  /^\s*(?:select|choose|pick|confirm|use|change|edit|which|where)\b(?:\s+[a-z]+){0,4}?\s+(?:address(?:es)?|deliver(?: it)?(?: to)?)\b\s*[?:]?/i;
/** Announces one value. */
const DETAIL =
  /^\s*(?:(?:full |your |customer |first |last )?name|(?:phone|mobile)(?: number| no\.?)?|e-?mail(?: id| address)?|\u0928\u093e\u092e)\s*(?::|$)/i;
const GREETING =
  /^\s*(?:hi|hello|hey|welcome(?: back)?|namaste|\u0928\u092e\u0938\u094d\u0924\u0947)[\s,]+(?!to\b|guest\b)/i;
const PRICE = /\u20b9|\brs\.?\s*\d|\binr\b/i;
/** Where the part about paying begins. A name or an address does not start like this. */
const PAYING =
  /^\s*(?:(?:choose|select|pick) (?:how|a way|your|a) (?:to pay|payment)|(?:payment|price|order|bill) (?:method|mode|option|detail|summary)s?|pay (?:by|with|using|on)\b|(?:upi|cod|net ?banking|wallets?|cards?|cash on delivery|(?:credit|debit)(?: (?:or|and|\/) (?:credit|debit))? cards?)(?![^\s(,/]))/i;
const FORM = 'input:not([type=radio]):not([type=checkbox]):not([type=hidden]):not([type=submit]), select, textarea';
/** Another part of the page. Any other heading right after an address is taken for the name in it. */
const PART =
  /^\s*(?:(?:your|my|the)\s+)?(?:bag|cart|basket|items?|products?|offers?|coupons?|gift|order|summary|review|contact|similar|you may|delivery (?:options?|method|speed|slot|time|date)|shipping (?:options?|method)|\u0911\u0930\u094d\u0921\u0930|\u092d\u0941\u0917\u0924\u093e\u0928|\u092c\u0948\u0917)(?![\p{L}\p{M}])/iu;
const PRESSABLE = new Set(['a', 'button', 'summary']);

const LONGEST = 10;
const GREETING_WORDS = 5;

const isPressable = (run: Run) => PRESSABLE.has(tagOf(run.parent));
const isNextPart = ({ text }: Run) => [PRICE, ADDRESS, PAYING].some((starts) => starts.test(text));
const isHeading = (run: Run) => /^h[1-6]$|^t?head$|^th$/.test(tagOf(run.parent));

/** A larger number is a smaller heading. Words that are no heading count as one of the third size. */
const rankOf = ({ parent }: Run) => Number(/^h([1-6])$/.exec(tagOf(parent))?.[1] ?? 3);

const restOf = <T extends Piece>(piece: T, from: number): Echo<T>[] => {
  const start = from + piece.text.slice(from).search(/\S|$/);
  const price = piece.text.slice(start).search(PRICE);
  const end = price < 0 ? piece.text.length : start + price;
  return /[\p{L}\p{N}]/u.test(piece.text.slice(start, end)) ? [{ piece, start, end }] : [];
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
  const endsAt = (later: Run) =>
    isHeading(later) && (PART.test(later.text) || (later !== next && rankOf(later) <= rankOf(run)));
  for (const later of runs.slice(run.index + 1, run.index + 1 + most)) {
    if (!hasRun(box, later) || endsAt(later) || isNextPart(later)) break;
    if (!isPressable(later)) found.push({ piece: later, start: 0, end: later.text.length });
  }
  return found;
};

const announcedBy = (runs: readonly Run[], run: Run): Echo<Run>[] => {
  const address = ADDRESS.exec(run.text);
  if (address) return [...restOf(run, address[0].length), ...following(runs, run, LONGEST)];
  if (CHOOSES.test(run.text) && !isPressable(run)) return following(runs, run, LONGEST);
  const detail = DETAIL.exec(run.text);
  if (detail) {
    const rest = restOf(run, detail[0].length);
    return rest.length > 0 ? rest : following(runs, run, 1);
  }
  return greeted(run);
};

/** "Hi Asha, your bag is waiting" greets up to the comma. Without one, only a short line is a greeting. */
const greeted = <T extends Piece>(piece: T): Echo<T>[] => {
  const greeting = GREETING.exec(piece.text);
  if (!greeting) return [];
  const [echo] = restOf(piece, greeting[0].length);
  const name = echo && /^[^,!.|:\u2013\u2014]+/.exec(piece.text.slice(echo.start, echo.end))?.[0];
  if (!echo || !name) return [];
  if (name.trim().split(/\s+/).length < GREETING_WORDS && echo.start + name.length < echo.end)
    return [{ ...echo, end: echo.start + name.length }];
  return piece.text.trim().split(/\s+/).length > GREETING_WORDS ? [] : [echo];
};

/** The same for words that stand alone, such as a description or the title of the page. */
export const lineEchoes = <T extends Piece>(piece: T): Echo<T>[] => {
  const announced = ADDRESS.exec(piece.text) ?? DETAIL.exec(piece.text);
  return announced ? restOf(piece, announced[0].length) : greeted(piece);
};

export const blockEchoes = (runs: readonly Run[]): Echo<Run>[] => runs.flatMap((run) => announcedBy(runs, run));
