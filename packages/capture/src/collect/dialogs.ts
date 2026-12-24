// Requests laid over the page: sign up, install, allow, accept. Each keeps the same key however often it
// comes back, so the times can be counted.
import type { Dialog } from '@straight-audit/core';
import { encloses } from '../page/dom.ts';
import { clean, cut } from '../page/text.ts';
import type { ReadControl } from './controls.ts';
import type { Facts } from './facts.ts';
import type { Overlay } from './overlays.ts';
import type { Reading } from './reading.ts';
import { isTotal } from './words.ts';

type Asks = Dialog['asks'];

// The first match wins. An app offer often mentions a discount, and a sign-up form often mentions both.
const ASKS: readonly (readonly [Asks, RegExp])[] = [
  ['cookies', /\bcookies?\b|\btracking\b|\bprivacy preferences\b|\u0915\u0941\u0915\u0940/iu],
  [
    'notifications',
    /\bnotifications?\b|\b(?:alerts?|updates) on (?:your )?(?:phone|browser|desktop)\b|\u0928\u094b\u091f\u093f\u092b/iu,
  ],
  [
    'app',
    /\b(?:install|download|get|open|use|try|switch to|continue (?:in|on))\b.{0,40}\bapp\b|\bapp (?:only|store|exclusive)\b|\bplay ?store\b|\bapp (?:is|pe|par|mein)\b|\b(?:in|on|with) (?:our|the) app\b|(?<!\p{L})\u0910\u092a(?![\p{L}\p{M}])/iu,
  ],
  [
    'signup',
    /\bsign ?up\b|\bcreate (?:an |your )?account\b|\bregister\b|\bsubscribe\b|\bnewsletter\b|\bmailing list\b|\bjoin (?:us|the|our|now|free)\b|\bbecome a member\b|\bwhats ?app updates\b|\bwhats ?app\b.{0,60}\b(?:messages?|offers?|news|prints?|deals?)\b|\b(?:on|par) whats ?app\b|whats ?app \u092a\u0930|\u0938\u093e\u0907\u0928 ?\u0905\u092a|\u0938\u0926\u0938\u094d\u092f \u092c\u0928\u0947|\u0916\u093e\u0924\u093e \u092c\u0928\u093e|\u091c\u0941\u0921\u093c?\u0947\u0902/iu,
  ],
  [
    'login',
    /\blog ?in\b|\bsign ?in\b|\benter (?:your )?(?:mobile|phone)\b|\bverify (?:your )?(?:mobile|phone|number)\b/iu,
  ],
  [
    'upsell',
    /\b(?:add|protect|cover|care|insurance|warranty|upgrade|complete the look|goes well|pair (?:it )?with|bundle|gift ?wrap)\b/iu,
  ],
  [
    'offer',
    /\b(?:offer|discount|coupon|% ?off|\boff\b|deal|sale|spin|win|save|unlock|reward|cashback|free)\b|\u20b9|\u0911\u092b\u093c?\u0930|\u091b\u0942\u091f|\u0915\u0942\u092a\u0928/iu,
  ],
];

const asksFor = (text: string): Asks => ASKS.find(([, words]) => words.test(text))?.[0] ?? 'other';

const MOST_LINES = 60;

const textOf = ({ lines, look }: Reading, { element }: Overlay): string => {
  const inside: string[] = [];
  for (const { runs, text } of lines) {
    const [first] = runs;
    if (!first || inside.length >= MOST_LINES) break;
    if (encloses(element, first.node) && look.isSeen(first.parent, first.scene)) inside.push(text);
  }
  return clean(inside.join(' '));
};

/** Without digits and marks: a countdown or a changing price does not make it a new request. */
const keyOf = (asks: Asks, head: string): string =>
  cut(
    `${asks}:${head
      .toLowerCase()
      .replace(/[^\p{L}\p{M}]+/gu, '-')
      .replace(/^-|-$/g, '')}`,
    80,
  );

export interface OpenDialog {
  readonly overlay: Overlay;
  readonly id: string;
  readonly text: string;
  readonly asks: Asks;
}

/** The overlays that ask for something. A drawer with the bag or a menu is not a request. */
export const findDialogs = (facts: Facts): OpenDialog[] => {
  const { reading } = facts;
  const totals = facts.entries().filter(({ label }) => isTotal(label));
  return facts
    .overlays()
    .filter(({ element, isStep }) => !isStep && !totals.some(({ box }) => encloses(element, box)))
    .map((overlay) => ({ overlay, text: textOf(reading, overlay) }))
    .map(({ overlay, text }) => ({ overlay, text, asks: asksFor(text) }))
    .filter(({ overlay, text, asks }) => text !== '' && (asks !== 'other' || isAsking(facts, overlay)))
    .map((dialog, index) => ({ ...dialog, id: `${reading.id}.d${index + 1}` }));
};

/** Not every box on the page is a request: a size guide has no answer to give, and a menu only leads on. */
const isAsking = (facts: Facts, { element, blocking }: Overlay): boolean =>
  blocking && element.querySelector('nav') === null && hasAnswers(facts, element);

/**
 * A yes or a no by its words. Where the words are not known, a question with two answers, or a box that can only be
 * left by pressing what it wants.
 */
const hasAnswers = (facts: Facts, element: Element): boolean => {
  const kinds = facts
    .handles()
    .filter(({ spot }) => encloses(element, spot.element))
    .map(({ kind }) => kind);
  if (kinds.some((kind) => /accept|decline|next/.test(kind))) return true;
  const unclear = kinds.filter((kind) => kind === 'other');
  return kinds.includes('close')
    ? unclear.length === 2 && facts.reading.lines.some(isQuestionIn(element))
    : unclear.length > 0;
};

const isQuestionIn =
  (element: Element) =>
  ({ runs: [first], text }: Reading['lines'][number]) =>
    /\?\s*$/.test(text) && first !== undefined && encloses(element, first.node);

export const readDialogs = (facts: Facts, open: readonly OpenDialog[], controls: readonly ReadControl[]): Dialog[] =>
  open.map(({ overlay, id, text, asks }) => {
    const { element, rect, blocking, head, scene } = overlay;
    facts.reading.keep(id, element);
    return {
      id,
      key: keyOf(asks, head),
      text: cut(text, 600),
      asks,
      controls: controls
        .filter(({ control }) => control.group === id)
        .slice(0, 20)
        .map(({ control }) => control.id),
      blocking,
      rect,
      origin: facts.reading.originOf(element, { scene }),
    };
  });
